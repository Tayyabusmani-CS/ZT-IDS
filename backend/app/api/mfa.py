from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.security.dependencies import get_current_user
from app.security.jwt import decode_access_token
from app.security.mfa import generate_mfa_secret, get_provisioning_uri, verify_totp_code
from app.security.encryption import encrypt_secret, decrypt_secret
from app.security.step_up_store import mark_step_up_verified
from app.schemas.mfa import MFASetupResponse, MFAVerifyRequest

router = APIRouter(prefix="/auth/mfa", tags=["mfa"])
bearer_scheme = HTTPBearer()


@router.post("/setup", response_model=MFASetupResponse)
def setup_mfa(current_user: User = Depends(get_current_user), db: DBSession = Depends(get_db)):
    secret = generate_mfa_secret()
    current_user.mfa_secret = encrypt_secret(secret)
    current_user.mfa_enabled = False
    db.commit()

    uri = get_provisioning_uri(secret, current_user.username)
    return {"secret": secret, "provisioning_uri": uri}


@router.post("/enable")
def enable_mfa(payload: MFAVerifyRequest, current_user: User = Depends(get_current_user), db: DBSession = Depends(get_db)):
    if not current_user.mfa_secret:
        raise HTTPException(status_code=400, detail="Call /auth/mfa/setup first")

    secret = decrypt_secret(current_user.mfa_secret)
    if not verify_totp_code(secret, payload.code):
        raise HTTPException(status_code=400, detail="Invalid TOTP code")

    current_user.mfa_enabled = True
    db.commit()
    return {"status": "MFA enabled"}


@router.post("/step-up")
def step_up_verify(
    payload: MFAVerifyRequest,
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: DBSession = Depends(get_db),
):
    """
    Deliberately does NOT depend on get_current_user -- that dependency
    would immediately re-block this exact request with STEP_UP_MFA again,
    since risk hasn't changed yet. Instead we decode the token directly to
    identify who/which session is attempting step-up.
    """
    token_payload = decode_access_token(credentials.credentials)
    if token_payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    user_id = token_payload.get("sub")
    session_id = token_payload.get("session_id")

    user = db.query(User).filter(User.id == user_id).first()
    if user is None or not user.mfa_enabled or not user.mfa_secret:
        raise HTTPException(status_code=400, detail="MFA is not enabled for this account")

    secret = decrypt_secret(user.mfa_secret)
    if not verify_totp_code(secret, payload.code):
        raise HTTPException(status_code=400, detail="Invalid TOTP code")

    mark_step_up_verified(session_id)
    return {"status": "Step-up verification successful", "grace_period_minutes": 5}
