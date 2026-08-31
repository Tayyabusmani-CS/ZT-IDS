from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.models.alert import Alert, AlertStatus
from app.security.dependencies import require_role, get_current_user
from app.schemas.alert import AlertStatusUpdate

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("/")
def list_alerts(db: DBSession = Depends(get_db), current_user: User = Depends(require_role("admin"))):
    alerts = db.query(Alert).order_by(Alert.created_at.desc()).all()
    return [
        {
            "id": str(a.id),
            "user_id": str(a.user_id) if a.user_id else None,
            "target_username": a.target_username,
            "severity": a.severity.value,
            "title": a.title,
            "evidence": a.evidence,
            "risk_score": a.risk_score,
            "recommended_action": a.recommended_action,
            "status": a.status.value,
            "created_at": a.created_at,
            "updated_at": a.updated_at,
        }
        for a in alerts
    ]


@router.get("/me")
def list_my_alerts(db: DBSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    A user's own recent alerts -- short, plain-language notes about what
    happened on their account, visible even when current risk has since
    been cleared back to 0 (so the dashboard isn't misleadingly blank
    right after an incident is resolved).
    """
    alerts = db.query(Alert).filter(
        Alert.user_id == current_user.id
    ).order_by(Alert.created_at.desc()).limit(5).all()

    return [
        {
            "id": str(a.id),
            "severity": a.severity.value,
            "title": a.title,
            "status": a.status.value,
            "created_at": a.created_at,
        }
        for a in alerts
    ]


@router.patch("/{alert_id}/status")
def update_alert_status(
    alert_id: str,
    payload: AlertStatusUpdate,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    if payload.status not in AlertStatus.__members__:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {list(AlertStatus.__members__)}")

    alert.status = AlertStatus[payload.status]
    db.commit()
    return {"status": "updated", "alert_id": alert_id, "new_status": alert.status.value}
