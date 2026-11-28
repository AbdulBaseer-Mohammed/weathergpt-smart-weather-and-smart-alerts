from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import ChatHistory, User
from app.schemas.schemas import ChatMessageRecord, ChatRequest, ChatResponse
from app.workflows.orchestrator import run_weather_assistant

router = APIRouter(prefix="/api/assistant", tags=["AI Assistant"])


@router.post("/chat", response_model=ChatResponse)
async def chat_with_assistant(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Execute the LangGraph multi-agent weather assistant workflow and persist chat history.
    """
    lang = payload.language or current_user.preferred_language or "en"

    user_msg = ChatHistory(
        user_id=current_user.id,
        session_id=payload.session_id,
        role="user",
        content=payload.message,
        location_context=payload.location or current_user.default_location,
        language=lang,
        agent_trace=[],
        data_sources=[],
    )
    db.add(user_msg)
    db.commit()

    result = await run_weather_assistant(
        message=payload.message,
        location=payload.location,
        language=lang,
        db=db,
        user=current_user,
        session_id=payload.session_id,
    )

    assistant_msg = ChatHistory(
        user_id=current_user.id,
        session_id=payload.session_id,
        role="assistant",
        content=result["reply"],
        location_context=result["location_used"],
        language=lang,
        agent_trace=result.get("agent_trace", []),
        data_sources=result.get("data_sources", []),
    )
    db.add(assistant_msg)
    db.commit()

    return result


@router.get("/history", response_model=List[ChatMessageRecord])
def get_chat_history(
    session_id: str = Query(default="default"),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve stored conversation history for the authenticated user."""
    rows = (
        db.query(ChatHistory)
        .filter(
            ChatHistory.user_id == current_user.id,
            ChatHistory.session_id == session_id,
        )
        .order_by(ChatHistory.created_at.asc())
        .limit(limit)
        .all()
    )
    return rows


@router.delete("/history", status_code=204)
def clear_chat_history(
    session_id: str = Query(default="default"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Clear conversation history for the given session."""
    db.query(ChatHistory).filter(
        ChatHistory.user_id == current_user.id,
        ChatHistory.session_id == session_id,
    ).delete()
    db.commit()
    return None
