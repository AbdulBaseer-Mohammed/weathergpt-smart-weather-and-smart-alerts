from typing import List

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.database.session import get_db
from app.models.models import User
from app.models.travel_models import TravelPreference, TravelSearchHistory
from app.schemas.travel_schemas import (
    PlanJourneyRequest,
    PlanJourneyResponse,
    TravelHistoryItem,
    TravelPreferenceResponse,
    TravelPreferenceUpdate,
)
from app.services import travel_service

router = APIRouter(prefix="/api/travel", tags=["Smart Travel Mode"])


@router.get("/autocomplete")
async def autocomplete_places(
    q: str = Query(..., min_length=2, max_length=120),
    limit: int = Query(default=7, ge=1, le=12),
):
    """Autocomplete cities, landmarks, airports, transit hubs, villages, and streets."""
    return await travel_service.search_travel_places(query=q, limit=limit)


@router.post("/plan-journey", response_model=PlanJourneyResponse)
async def plan_journey(
    payload: PlanJourneyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_optional_user),
):
    """Calculate route geometry, transit options, segment-by-segment weather & CPCB AQI."""
    result = await travel_service.plan_smart_journey(payload=payload)

    if current_user:
        db.add(
            TravelSearchHistory(
                user_id=current_user.id,
                origin_name=result.origin["name"],
                origin_lat=result.origin["latitude"],
                origin_lon=result.origin["longitude"],
                destination_name=result.destination["name"],
                destination_lat=result.destination["latitude"],
                destination_lon=result.destination["longitude"],
                transport_mode=result.transport_mode,
                waypoints_json=[w.model_dump() for w in payload.waypoints],
                distance_km=result.primary_route.distance_km,
                duration_minutes=result.primary_route.duration_minutes,
                overall_risk_level=result.overall_hazard_level,
            )
        )
        pref = db.query(TravelPreference).filter(TravelPreference.user_id == current_user.id).first()
        if not pref:
            pref = TravelPreference(user_id=current_user.id, preferred_transport_mode=result.transport_mode)
            db.add(pref)
        else:
            pref.preferred_transport_mode = result.transport_mode
        db.commit()

    return result


@router.get("/preferences", response_model=TravelPreferenceResponse)
def get_travel_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return user's saved transport preference (defaults to Public Transit 'transit')."""
    pref = db.query(TravelPreference).filter(TravelPreference.user_id == current_user.id).first()
    return TravelPreferenceResponse(
        preferred_transport_mode=pref.preferred_transport_mode if pref else "transit"
    )


@router.put("/preferences", response_model=TravelPreferenceResponse)
def update_travel_preferences(
    payload: TravelPreferenceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Save user's preferred Travel Mode transport option."""
    pref = db.query(TravelPreference).filter(TravelPreference.user_id == current_user.id).first()
    if not pref:
        pref = TravelPreference(
            user_id=current_user.id,
            preferred_transport_mode=payload.preferred_transport_mode,
        )
        db.add(pref)
    else:
        pref.preferred_transport_mode = payload.preferred_transport_mode
    db.commit()
    return TravelPreferenceResponse(preferred_transport_mode=pref.preferred_transport_mode)


@router.get("/recent", response_model=List[TravelHistoryItem])
def list_recent_journeys(
    limit: int = Query(default=10, ge=1, le=30),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return recent Travel Mode searches for the authenticated user."""
    return (
        db.query(TravelSearchHistory)
        .filter(TravelSearchHistory.user_id == current_user.id)
        .order_by(TravelSearchHistory.created_at.desc())
        .limit(limit)
        .all()
    )


@router.delete("/recent", status_code=status.HTTP_204_NO_CONTENT)
def clear_recent_journeys(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(TravelSearchHistory).filter(TravelSearchHistory.user_id == current_user.id).delete()
    db.commit()
    return None
