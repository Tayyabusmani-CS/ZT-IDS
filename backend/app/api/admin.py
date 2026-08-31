from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.models.security_event import SecurityEvent
from app.models.alert import Alert, AlertStatus
from app.models.session import Session
from app.security.dependencies import require_role
from app.policy.risk_engine import calculate_risk_score

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users")
def list_users(
    db: DBSession = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    users = db.query(User).all()
    result = []
    for u in users:
        risk = calculate_risk_score(db, u.id)
        result.append({
            "id": str(u.id),
            "username": u.username,
            "email": u.email,
            "role": u.role.value,
            "is_active": u.is_active,
            "mfa_enabled": u.mfa_enabled,
            "risk_score": risk["risk_score"],
            "trust_score": risk["trust_score"],
        })
    return result


@router.post("/users/{user_id}/clear-risk")
def clear_user_risk(
    user_id: str,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    events_updated = db.query(SecurityEvent).filter(
        SecurityEvent.user_id == user_id,
        SecurityEvent.resolved == False,
    ).update({"resolved": True})

    alerts_updated = db.query(Alert).filter(
        Alert.user_id == user_id,
        Alert.status.in_([AlertStatus.OPEN, AlertStatus.INVESTIGATING]),
    ).update({"status": AlertStatus.RESOLVED}, synchronize_session=False)

    db.commit()

    return {
        "status": "Risk cleared",
        "user_id": user_id,
        "events_resolved": events_updated,
        "alerts_resolved": alerts_updated,
        "cleared_by": current_user.username,
    }


@router.get("/users/{user_id}/sessions")
def list_user_sessions(
    user_id: str,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    sessions = db.query(Session).filter(Session.user_id == user_id).order_by(Session.created_at.desc()).all()
    return [
        {
            "id": str(s.id),
            "ip_address": s.ip_address,
            "created_at": s.created_at,
            "last_active": s.last_active,
            "expires_at": s.expires_at,
            "revoked": s.revoked,
        }
        for s in sessions
    ]


@router.post("/users/{user_id}/sessions/{session_id}/revoke")
def admin_revoke_session(
    user_id: str,
    session_id: str,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    """
    Admin-initiated revocation of ANY user's session. The target user isn't
    disconnected instantly (JWTs are stateless), but their very next request
    will be blocked by the Policy Engine once it sees revoked=True -- the
    same mechanism proven in Phase 5. Frontend polling means this happens
    within seconds in practice.
    """
    session_obj = db.query(Session).filter(
        Session.id == session_id, Session.user_id == user_id
    ).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")

    session_obj.revoked = True
    session_obj.revoked_reason = f"Revoked by admin: {current_user.username}"
    db.commit()
    return {"status": "revoked", "session_id": session_id}
