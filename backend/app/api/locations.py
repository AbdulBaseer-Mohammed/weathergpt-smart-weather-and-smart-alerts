from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.models import SavedLocation, User
from app.schemas.schemas import SavedLocationCreate, SavedLocationResponse

router = APIRouter(prefix="/api/locations", tags=["Saved Locations"])


@router.get("", response_model=List[SavedLocationResponse])
def list_saved_locations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List all saved locations for the authenticated user."""
    return (
        db.query(SavedLocation)
        .filter(SavedLocation.user_id == current_user.id)
        .order_by(SavedLocation.is_primary.desc(), SavedLocation.created_at.desc())
        .all()
    )


@router.post("", response_model=SavedLocationResponse, status_code=status.HTTP_201_CREATED)
def add_saved_location(
    payload: SavedLocationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Save a favorite city/location for quick switching."""
    existing = (
        db.query(SavedLocation)
        .filter(
            SavedLocation.user_id == current_user.id,
            SavedLocation.city_name.ilike(payload.city_name.strip()),
        )
        .first()
    )
    if existing:
        if payload.is_primary:
            db.query(SavedLocation).filter(SavedLocation.user_id == current_user.id).update(
                {"is_primary": False}
            )
            existing.is_primary = True
            current_user.default_location = existing.city_name
            db.commit()
            db.refresh(existing)
        return existing

    if payload.is_primary:
        db.query(SavedLocation).filter(SavedLocation.user_id == current_user.id).update(
            {"is_primary": False}
        )
        current_user.default_location = payload.city_name.strip()

    row = SavedLocation(
        user_id=current_user.id,
        city_name=payload.city_name.strip(),
        country=payload.country,
        admin1=payload.admin1,
        latitude=payload.latitude,
        longitude=payload.longitude,
        timezone=payload.timezone or "auto",
        is_primary=payload.is_primary,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/{location_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_location(
    location_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a saved location owned by the authenticated user."""
    row = (
        db.query(SavedLocation)
        .filter(SavedLocation.id == location_id, SavedLocation.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Saved location not found.",
        )
    db.delete(row)
    db.commit()
    return None
