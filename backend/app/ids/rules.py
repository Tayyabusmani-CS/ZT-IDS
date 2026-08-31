from datetime import datetime, timedelta
from sqlalchemy.orm import Session as DBSession

from app.models.login_attempt import LoginAttempt
from app.models.security_event import SecurityEvent, EventType, EventSeverity
from app.policy.evaluate import evaluate_and_alert

RULES_CONFIG = {
    "BRUTE_FORCE": {
        "failed_attempts_threshold": 5,
        "window_minutes": 10,
        "severity": EventSeverity.HIGH,
        "cooldown_minutes": 0.5,
    },
    "NEW_DEVICE": {
        "severity": EventSeverity.MEDIUM,
    },
    "UNUSUAL_LOGIN_TIME": {
        "normal_start_hour": 6,
        "normal_end_hour": 23,
        "severity": EventSeverity.MEDIUM,
    },
}


def record_login_attempt(db: DBSession, username: str, user_id, ip_address: str, success: bool):
    attempt = LoginAttempt(
        username=username,
        user_id=user_id,
        ip_address=ip_address,
        success=success,
    )
    db.add(attempt)
    db.commit()


def check_brute_force(db: DBSession, username: str, user_id, ip_address: str) -> SecurityEvent | None:
    config = RULES_CONFIG["BRUTE_FORCE"]
    window_start = datetime.utcnow() - timedelta(minutes=config["window_minutes"])

    recent_failures = db.query(LoginAttempt).filter(
        LoginAttempt.username == username,
        LoginAttempt.success == False,
        LoginAttempt.timestamp >= window_start,
    ).count()

    if recent_failures < config["failed_attempts_threshold"]:
        return None

    cooldown_start = datetime.utcnow() - timedelta(minutes=config["cooldown_minutes"])
    dedup_query = db.query(SecurityEvent).filter(
        SecurityEvent.event_type == EventType.BRUTE_FORCE,
        SecurityEvent.timestamp >= cooldown_start,
        SecurityEvent.resolved == False,
    )
    if user_id:
        dedup_query = dedup_query.filter(SecurityEvent.user_id == user_id)
    else:
        dedup_query = dedup_query.filter(SecurityEvent.source_ip == ip_address, SecurityEvent.user_id.is_(None))

    if dedup_query.first():
        return None

    event = SecurityEvent(
        event_type=EventType.BRUTE_FORCE,
        severity=config["severity"],
        user_id=user_id,
        source_ip=ip_address,
        confidence=min(0.5 + (recent_failures * 0.1), 1.0),
        description=f"{recent_failures} failed login attempts for '{username}' within {config['window_minutes']} minutes",
        source="rule_engine",
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    evaluate_and_alert(db, user_id, triggering_event=event, target_username=username)

    return event


def check_new_device(db: DBSession, user_id, ip_address: str, is_new_device: bool) -> SecurityEvent | None:
    if not is_new_device:
        return None

    config = RULES_CONFIG["NEW_DEVICE"]
    event = SecurityEvent(
        event_type=EventType.NEW_DEVICE,
        severity=config["severity"],
        user_id=user_id,
        source_ip=ip_address,
        confidence=0.7,
        description="Login from a previously unseen device",
        source="rule_engine",
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    evaluate_and_alert(db, user_id, triggering_event=event)

    return event


def check_unusual_login_time(db: DBSession, user_id, ip_address: str) -> SecurityEvent | None:
    config = RULES_CONFIG["UNUSUAL_LOGIN_TIME"]
    current_hour = datetime.utcnow().hour

    if config["normal_start_hour"] <= current_hour < config["normal_end_hour"]:
        return None

    event = SecurityEvent(
        event_type=EventType.UNUSUAL_LOGIN_TIME,
        severity=config["severity"],
        user_id=user_id,
        source_ip=ip_address,
        confidence=0.6,
        description=f"Login occurred at unusual hour ({current_hour}:00 UTC)",
        source="rule_engine",
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    evaluate_and_alert(db, user_id, triggering_event=event)

    return event
