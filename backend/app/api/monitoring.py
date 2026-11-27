from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import ActivityWeatherAssessment, PlannedActivity, User, WeatherMonitoringJob
from app.monitoring.engine import evaluate_activity_weather
from app.scheduler.worker import sync_jobs_for_activity
from app.schemas.schemas_v2 import (
    AssessmentSummaryResponse,
    MonitoringControlRequest,
    MonitoringJobResponse,
    MonitoringStatusResponse,
)

router = APIRouter(prefix="/api/monitoring", tags=["Weather Monitoring"])


@router.post("/start", response_model=MonitoringStatusResponse)
async def start_monitoring(
    payload: MonitoringControlRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Enable background weather monitoring for a planned activity and optionally evaluate immediately."""
    activity = (
        db.query(PlannedActivity)
        .filter(PlannedActivity.id == payload.plan_id, PlannedActivity.user_id == current_user.id)
        .first()
    )
    if not activity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")

    activity.monitoring_enabled = True
    if activity.status == "cancelled":
        activity.status = "active"
    db.commit()
    sync_jobs_for_activity(db, activity)

    latest = None
    if payload.run_immediate_check:
        latest = await evaluate_activity_weather(db, activity, notify_on_risk=True)
        db.refresh(activity)
    else:
        latest = (
            db.query(ActivityWeatherAssessment)
            .filter(ActivityWeatherAssessment.activity_id == activity.id)
            .order_by(ActivityWeatherAssessment.assessed_at_utc.desc())
            .first()
        )

    jobs = (
        db.query(WeatherMonitoringJob)
        .filter(WeatherMonitoringJob.activity_id == activity.id)
        .order_by(WeatherMonitoringJob.scheduled_for_utc.asc())
        .all()
    )

    return MonitoringStatusResponse(
        plan_id=activity.id,
        monitoring_enabled=activity.monitoring_enabled,
        monitoring_status=activity.monitoring_status,
        forecast_status=activity.forecast_status,
        last_forecast_check_at=activity.last_forecast_check_at,
        last_risk_level=activity.last_risk_level,
        jobs=[MonitoringJobResponse.model_validate(j) for j in jobs],
        latest_assessment=AssessmentSummaryResponse.model_validate(latest) if latest else None,
    )


@router.post("/stop", response_model=MonitoringStatusResponse)
def stop_monitoring(
    payload: MonitoringControlRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stop/pause background monitoring and cancel pending jobs for a planned activity."""
    activity = (
        db.query(PlannedActivity)
        .filter(PlannedActivity.id == payload.plan_id, PlannedActivity.user_id == current_user.id)
        .first()
    )
    if not activity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")

    activity.monitoring_enabled = False
    activity.monitoring_status = "Monitoring paused"
    db.commit()
    sync_jobs_for_activity(db, activity)

    jobs = (
        db.query(WeatherMonitoringJob)
        .filter(WeatherMonitoringJob.activity_id == activity.id)
        .order_by(WeatherMonitoringJob.scheduled_for_utc.asc())
        .all()
    )
    latest = (
        db.query(ActivityWeatherAssessment)
        .filter(ActivityWeatherAssessment.activity_id == activity.id)
        .order_by(ActivityWeatherAssessment.assessed_at_utc.desc())
        .first()
    )
    return MonitoringStatusResponse(
        plan_id=activity.id,
        monitoring_enabled=activity.monitoring_enabled,
        monitoring_status=activity.monitoring_status,
        forecast_status=activity.forecast_status,
        last_forecast_check_at=activity.last_forecast_check_at,
        last_risk_level=activity.last_risk_level,
        jobs=[MonitoringJobResponse.model_validate(j) for j in jobs],
        latest_assessment=AssessmentSummaryResponse.model_validate(latest) if latest else None,
    )


@router.get("/status/{plan_id}", response_model=MonitoringStatusResponse)
def get_monitoring_status(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get monitoring status, scheduled jobs, and latest weather assessment for an activity."""
    activity = (
        db.query(PlannedActivity)
        .filter(PlannedActivity.id == plan_id, PlannedActivity.user_id == current_user.id)
        .first()
    )
    if not activity:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Planned activity not found.")

    jobs = (
        db.query(WeatherMonitoringJob)
        .filter(WeatherMonitoringJob.activity_id == activity.id)
        .order_by(WeatherMonitoringJob.scheduled_for_utc.asc())
        .all()
    )
    latest = (
        db.query(ActivityWeatherAssessment)
        .filter(ActivityWeatherAssessment.activity_id == activity.id)
        .order_by(ActivityWeatherAssessment.assessed_at_utc.desc())
        .first()
    )
    return MonitoringStatusResponse(
        plan_id=activity.id,
        monitoring_enabled=activity.monitoring_enabled,
        monitoring_status=activity.monitoring_status,
        forecast_status=activity.forecast_status,
        last_forecast_check_at=activity.last_forecast_check_at,
        last_risk_level=activity.last_risk_level,
        jobs=[MonitoringJobResponse.model_validate(j) for j in jobs],
        latest_assessment=AssessmentSummaryResponse.model_validate(latest) if latest else None,
    )
