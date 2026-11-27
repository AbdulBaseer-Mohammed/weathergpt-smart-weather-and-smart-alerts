from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.agents.risk_agent import run_risk_agent
from app.api.deps import get_optional_user
from app.models.models import User
from app.schemas.schemas import RiskAnalysisResponse
from app.services.open_meteo import (
    LocationNotFoundError,
    WeatherAPIUnavailableError,
    resolve_location_and_weather,
)

router = APIRouter(prefix="/api/risk", tags=["Risk Analysis"])


@router.get("/analysis", response_model=RiskAnalysisResponse)
async def get_risk_analysis(
    location: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lon: Optional[float] = Query(default=None),
    user: Optional[User] = Depends(get_optional_user),
):
    """Compute transparent deterministic weather risk analysis for a location."""
    target = location or (user.default_location if user else "Hyderabad")
    try:
        bundle = await resolve_location_and_weather(
            location=target, latitude=lat, longitude=lon, hourly_hours=48
        )
    except LocationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except WeatherAPIUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))

    result = run_risk_agent(bundle)
    analysis = result["analysis"]
    return RiskAnalysisResponse(
        location_name=analysis["location_name"],
        overall_level=analysis["overall_level"],
        overall_score=analysis["overall_score"],
        disclaimer=analysis["disclaimer"],
        calculated_at=analysis["calculated_at"],
        source=analysis["source"],
        risks=analysis["risks"],
    )
