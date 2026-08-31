import hashlib
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.models.device import Device, DeviceStatus
from app.models.session import Session
from app.schemas.user import UserRegister, UserLogin, UserResponse, Token
from app.security.password import hash_password, verify_password
from app.security.jwt import create_access_token
from app.ids.rules import record_login_attempt, check_brute_force, check_new_device, check_unusual_login_time

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserRegister, db: DBSession = Depends(get_db)):
    existing = db.query(User).filter(
        (User.username == user_in.username) | (User.email == user_in.email)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already registered")

    new_user = User(
        username=user_in.username,
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=Token)
def login(credentials: UserLogin, request: Request, db: DBSession = Depends(get_db)):
    user = db.query(User).filter(User.username == credentials.username).first()
    client_ip = request.client.host if request.client else "unknown"

    if not user or not verify_password(credentials.password, user.hashed_password):
        record_login_attempt(
            db, username=credentials.username,
            user_id=user.id if user else None,
            ip_address=client_ip, success=False,
        )
        check_brute_force(
            db, username=credentials.username,
            user_id=user.id if user else None,
            ip_address=client_ip,
        )
        raise HTTPException(status_code=401, detail="Invalid username or password")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled")

    record_login_attempt(db, username=user.username, user_id=user.id, ip_address=client_ip, success=True)

    user_agent = request.headers.get("user-agent", "unknown")
    fingerprint = hashlib.sha256(f"{user_agent}".encode()).hexdigest()

    device = db.query(Device).filter(
        Device.user_id == user.id, Device.device_fingerprint == fingerprint
    ).first()

    is_new_device = device is None

    if device is None:
        device = Device(
            user_id=user.id,
            device_fingerprint=fingerprint,
            browser_info=user_agent,
            status=DeviceStatus.NEW,
            session_count=1,
        )
        db.add(device)
    else:
        device.session_count = (device.session_count or 0) + 1
        if device.status == DeviceStatus.NEW:
            device.status = DeviceStatus.KNOWN

    db.commit()
    db.refresh(device)

    check_new_device(db, user_id=user.id, ip_address=client_ip, is_new_device=is_new_device)
    check_unusual_login_time(db, user_id=user.id, ip_address=client_ip)

    new_session = Session(
        user_id=user.id,
        device_id=device.id,
        ip_address=client_ip,
        expires_at=datetime.utcnow() + timedelta(hours=8),
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)

    token = create_access_token({
        "sub": str(user.id),
        "role": user.role.value,
        "session_id": str(new_session.id),
    })
    return {"access_token": token}
