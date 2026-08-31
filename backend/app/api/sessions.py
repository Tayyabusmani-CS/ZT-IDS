from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.models.session import Session
from app.security.dependencies import get_current_user
from app.security.jwt import decode_access_token

router = APIRouter(prefix="/sessions", tags=["sessions"])
bearer_scheme = HTTPBearer()


@router.get("/current")
def get_current_session(credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)):
    payload = decode_access_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return {"session_id": payload.get("session_id"), "user_id": payload.get("sub")}


@router.get("/")
def list_my_sessions(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: DBSession = Depends(get_db),
):
    token_payload = decode_access_token(credentials.credentials)
    current_session_id = token_payload.get("session_id") if token_payload else None

    sessions = db.query(Session).filter(Session.user_id == current_user.id).order_by(Session.created_at.desc()).all()
    return [
        {
            "id": str(s.id),
            "device_id": str(s.device_id),
            "ip_address": s.ip_address,
            "created_at": s.created_at,
            "last_active": s.last_active,
            "expires_at": s.expires_at,
            "revoked": s.revoked,
            "is_current": str(s.id) == current_session_id,
        }
        for s in sessions
    ]


@router.post("/{session_id}/revoke")
def revoke_session(session_id: str, current_user: User = Depends(get_current_user), db: DBSession = Depends(get_db)):
    session_obj = db.query(Session).filter(
        Session.id == session_id, Session.user_id == current_user.id
    ).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Session not found")

    session_obj.revoked = True
    session_obj.revoked_reason = "Manually revoked by user"
    db.commit()
    return {"status": "revoked", "session_id": session_id}
