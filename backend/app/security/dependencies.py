from datetime import datetime
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.models.session import Session
from app.security.jwt import decode_access_token
from app.security.step_up_store import is_step_up_verified
from app.policy.engine import evaluate_session_context, PolicyAction
from app.policy.risk_engine import calculate_risk_score
from app.policy.alerting import maybe_create_alert

bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: DBSession = Depends(get_db),
) -> User:
    payload = decode_access_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = payload.get("sub")
    session_id = payload.get("session_id")

    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    session_obj = db.query(Session).filter(Session.id == session_id).first()
    session_valid = (
        session_obj is not None
        and not session_obj.revoked
        and session_obj.expires_at > datetime.utcnow()
    )

    risk_result = calculate_risk_score(db, user.id)

    decision = evaluate_session_context(
        session_valid=session_valid,
        risk_score=risk_result["risk_score"],
        contributors=risk_result["contributors"],
    )

    if decision.action == PolicyAction.SESSION_REVOCATION:
        maybe_create_alert(db, user.id, decision.action, decision.risk_score, decision.reasons)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"message": "Access denied by policy", "decision": decision.to_dict()},
        )

    if decision.action == PolicyAction.STEP_UP_MFA:
        if is_step_up_verified(session_id):
            decision.action = PolicyAction.ALLOW_WITH_MONITORING
            decision.reasons.append("Step-up MFA verified within grace period")
        else:
            maybe_create_alert(db, user.id, PolicyAction.STEP_UP_MFA, decision.risk_score, decision.reasons)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"message": "Step-up authentication required", "decision": decision.to_dict()},
            )

    if session_obj:
        session_obj.last_active = datetime.utcnow()
        db.commit()

    user._policy_decision = decision.to_dict()
    user._session_id = session_id
    return user


def require_role(*allowed_roles: str):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.value not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {allowed_roles}",
            )
        return current_user
    return role_checker
