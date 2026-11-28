import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Dict, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import SessionLocal
from app.models.models import (
    PlannedActivity,
    User,
    WeatherAlarmPreference,
    WeatherMonitoringJob,
)
from app.monitoring.engine import evaluate_activity_weather
from app.notifications.dispatcher import dispatch_central_notification

logger = logging.getLogger("weathergpt.scheduler")
WORKER_ID = f"worker-{uuid.uuid4().hex[:8]}"

INTERVAL_DELTAS: Dict[str, timedelta] = {
    "7d": timedelta(days=7),
    "3d": timedelta(days=3),
    "24h": timedelta(hours=24),
    "3h": timedelta(hours=3),
}


def sync_jobs_for_activity(db: Session, activity: PlannedActivity) -> None:
    """
    Create or update persistent database-backed monitoring & reminder jobs
    for a PlannedActivity. Stops/cancels jobs if monitoring is disabled or activity cancelled.
    """
    now_utc = datetime.now(timezone.utc)
    if activity.status in ("cancelled", "completed") or not activity.monitoring_enabled:
        (
            db.query(WeatherMonitoringJob)
            .filter(
                WeatherMonitoringJob.activity_id == activity.id,
                WeatherMonitoringJob.status.in_(["pending", "running", "paused"]),
            )
            .update(
                {"status": "cancelled" if activity.status != "active" else "paused"},
                synchronize_session=False,
            )
        )
        db.commit()
        return

    prefs = activity.reminder_preferences or {}
    intervals = prefs.get("intervals") or ["7d", "3d", "24h", "3h"]
    custom_mins = prefs.get("custom_minutes_before")

    start_utc = activity.start_at_utc
    if start_utc.tzinfo is None:
        start_utc = start_utc.replace(tzinfo=timezone.utc)

    desired_jobs = []
    for label in intervals:
        delta = INTERVAL_DELTAS.get(label)
        if delta:
            sched = start_utc - delta
            if sched > now_utc - timedelta(minutes=30):
                desired_jobs.append((f"reminder_{label}", sched))

    if custom_mins:
        sched_custom = start_utc - timedelta(minutes=int(custom_mins))
        if sched_custom > now_utc - timedelta(minutes=30):
            desired_jobs.append(("reminder_custom", sched_custom))

    # Periodic forecast check job (immediate check or next 3h window)
    desired_jobs.append(("forecast_check", now_utc))

    for job_type, sched_utc in desired_jobs:
        idem_key = f"job:{activity.id}:{job_type}:{sched_utc.strftime('%Y%m%d%H%M')}"
        existing = (
            db.query(WeatherMonitoringJob)
            .filter(
                WeatherMonitoringJob.activity_id == activity.id,
                WeatherMonitoringJob.job_type == job_type,
                WeatherMonitoringJob.status.in_(["pending", "running", "paused"]),
            )
            .first()
        )
        if existing:
            if existing.status == "paused":
                existing.status = "pending"
            existing.scheduled_for_utc = sched_utc
            existing.timezone = activity.timezone
            continue

        dup = (
            db.query(WeatherMonitoringJob)
            .filter(WeatherMonitoringJob.idempotency_key == idem_key)
            .first()
        )
        if dup:
            continue

        db.add(
            WeatherMonitoringJob(
                user_id=activity.user_id,
                activity_id=activity.id,
                job_type=job_type,
                scheduled_for_utc=sched_utc,
                timezone=activity.timezone,
                status="pending",
                idempotency_key=idem_key,
            )
        )

    db.commit()


def recover_stale_jobs(db: Session, stale_minutes: int = 5) -> int:
    """Recover jobs left in 'running' state after a backend crash or restart."""
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=stale_minutes)
    stale_jobs = (
        db.query(WeatherMonitoringJob)
        .filter(
            WeatherMonitoringJob.status == "running",
            (WeatherMonitoringJob.locked_at.is_(None)) | (WeatherMonitoringJob.locked_at < cutoff),
        )
        .all()
    )
    count = 0
    for job in stale_jobs:
        job.status = "pending"
        job.locked_by = None
        job.locked_at = None
        count += 1
    if count:
        db.commit()
    return count


async def run_due_monitoring_cycle(
    db: Session,
    worker_id: str = WORKER_ID,
    now_override: Optional[datetime] = None,
) -> Dict[str, int]:
    """
    Process all due monitoring & advance reminder jobs with lock prevention,
    retry backoff, and snooze awareness.
    """
    now_utc = now_override or datetime.now(timezone.utc)
    processed = 0
    failed = 0
    notifications_sent = 0

    due_jobs = (
        db.query(WeatherMonitoringJob)
        .filter(
            WeatherMonitoringJob.status == "pending",
            WeatherMonitoringJob.scheduled_for_utc <= now_utc,
        )
        .order_by(WeatherMonitoringJob.scheduled_for_utc.asc())
        .limit(25)
        .all()
    )

    for job in due_jobs:
        # Optimistic lock check to prevent duplicate multi-worker execution
        updated = (
            db.query(WeatherMonitoringJob)
            .filter(
                WeatherMonitoringJob.id == job.id,
                WeatherMonitoringJob.status == "pending",
            )
            .update(
                {
                    "status": "running",
                    "locked_by": worker_id,
                    "locked_at": now_utc,
                },
                synchronize_session=False,
            )
        )
        db.commit()
        if updated == 0:
            continue

        db.refresh(job)
        activity = db.query(PlannedActivity).filter(PlannedActivity.id == job.activity_id).first()
        if not activity or activity.status in ("cancelled", "completed") or not activity.monitoring_enabled:
            job.status = "cancelled"
            job.locked_by = None
            db.commit()
            continue

        try:
            assessment = await evaluate_activity_weather(db, activity, notify_on_risk=True)

            if job.job_type.startswith("reminder_"):
                user = db.query(User).filter(User.id == activity.user_id).first()
                alarms = (
                    db.query(WeatherAlarmPreference)
                    .filter(WeatherAlarmPreference.activity_id == activity.id)
                    .all()
                )
                is_snoozed = any(
                    a.snoozed_until_utc
                    and a.snoozed_until_utc.replace(tzinfo=timezone.utc) > now_utc
                    for a in alarms
                )
                if user and not is_snoozed:
                    label = job.job_type.replace("reminder_", "").upper()
                    priority = (activity.reminder_preferences or {}).get("priority", "INFORMATIONAL")
                    if assessment.official_warning_received:
                        priority = "URGENT"

                    body = (
                        f"Upcoming {activity.category}: '{activity.title}' in {activity.location_name} "
                        f"on {activity.planned_date} at {activity.start_time} ({activity.timezone}).\n"
                        f"Forecast Status: {assessment.forecast_status}\n"
                        f"Risk Summary: {assessment.risk_summary}"
                    )
                    res = await dispatch_central_notification(
                        db=db,
                        user=user,
                        title=f"WeatherGPT {label} Reminder — {activity.title}",
                        message=body,
                        priority=priority,
                        severity=assessment.overall_risk_level or "LOW",
                        activity_id=activity.id,
                        alarm_id=alarms[0].id if alarms else None,
                        idempotency_key=f"notif:{job.idempotency_key}",
                        payload={"route": f"/calendar?planId={activity.id}", "activity_id": activity.id},
                    )
                    if not res.get("deduplicated"):
                        notifications_sent += 1
                job.status = "completed"
            else:
                # Re-schedule periodic forecast check every 6 hours until event ends
                end_utc = activity.end_at_utc
                if end_utc.tzinfo is None:
                    end_utc = end_utc.replace(tzinfo=timezone.utc)
                if activity.status == "active" and end_utc > now_utc + timedelta(hours=6):
                    job.status = "pending"
                    job.scheduled_for_utc = now_utc + timedelta(hours=6)
                    job.next_run_at = job.scheduled_for_utc
                else:
                    job.status = "completed"

            job.last_run_at = now_utc
            job.locked_by = None
            job.locked_at = None
            job.last_error = None
            db.commit()
            processed += 1
        except Exception as exc:
            logger.exception("Monitoring job %s failed", job.id)
            job.attempts += 1
            job.last_error = str(exc)
            job.locked_by = None
            job.locked_at = None
            if job.attempts >= job.max_attempts:
                job.status = "failed"
            else:
                job.status = "pending"
                job.scheduled_for_utc = now_utc + timedelta(minutes=5 * job.attempts)
            db.commit()
            failed += 1

    return {"processed": processed, "failed": failed, "notifications_sent": notifications_sent}


async def run_opted_in_early_warnings(db: Session) -> int:
    """Evaluate real weather warnings for users who opted into WhatsApp, SMS, or push alerts."""
    from app.models.notification_models import NotificationConsent
    from app.services.multichannel_notifications import WeatherAlertScheduler
    from app.services.official_feeds import check_official_warning_feeds
    from app.services.open_meteo import resolve_location_and_weather

    opted_users = (
        db.query(User)
        .join(NotificationConsent, NotificationConsent.user_id == User.id)
        .filter(
            User.is_active.is_(True),
            (NotificationConsent.whatsapp_opt_in.is_(True)) | (NotificationConsent.sms_opt_in.is_(True)),
        )
        .limit(20)
        .all()
    )
    dispatched_total = 0
    for u in opted_users:
        try:
            target = u.default_location or "Hyderabad"
            bundle = await resolve_location_and_weather(location=target, hourly_hours=48)
            cur = bundle["current"]
            official = await check_official_warning_feeds(
                location_name=cur.get("location_name", target),
                admin1=cur.get("admin1", ""),
                country=cur.get("country", ""),
            )
            res = await WeatherAlertScheduler.evaluate_and_dispatch(
                db=db,
                user=u,
                weather_bundle=bundle,
                official_warnings=official.get("warnings") or [],
            )
            dispatched_total += len(res)
        except Exception:
            logger.exception("Early warning check failed for user %s", u.id)
    return dispatched_total


class BackgroundWeatherScheduler:
    """Asyncio-based persistent background monitoring loop integrated into FastAPI lifespan."""

    def __init__(self) -> None:
        self._task: Optional[asyncio.Task] = None
        self._stop_event = asyncio.Event()

    async def start(self) -> None:
        settings = get_settings()
        if not settings.MONITORING_ENABLED:
            return
        db = SessionLocal()
        try:
            recovered = recover_stale_jobs(db, stale_minutes=0)
            if recovered:
                logger.info("Recovered %s stale monitoring jobs on startup.", recovered)
        finally:
            db.close()

        self._stop_event.clear()
        self._task = asyncio.create_task(self._loop(settings.MONITORING_POLL_INTERVAL_SECONDS))

    async def stop(self) -> None:
        self._stop_event.set()
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass

    async def _loop(self, interval_seconds: int) -> None:
        while not self._stop_event.is_set():
            try:
                db = SessionLocal()
                try:
                    await run_due_monitoring_cycle(db)
                    await run_opted_in_early_warnings(db)
                finally:
                    db.close()
            except Exception:
                logger.exception("Error in background weather scheduler cycle")
            try:
                await asyncio.wait_for(self._stop_event.wait(), timeout=interval_seconds)
            except asyncio.TimeoutError:
                continue


weather_scheduler = BackgroundWeatherScheduler()
