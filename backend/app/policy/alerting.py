from datetime import datetime, timedelta
from sqlalchemy.orm import Session as DBSession

from app.models.alert import Alert, AlertSeverity, AlertStatus
from app.models.security_event import SecurityEvent
from app.policy.engine import PolicyAction

ACTION_TO_SEVERITY = {
    PolicyAction.STEP_UP_MFA: AlertSeverity.MEDIUM,
    PolicyAction.LIMIT_RESOURCE_ACCESS: AlertSeverity.HIGH,
    PolicyAction.SESSION_REVOCATION: AlertSeverity.CRITICAL,
    PolicyAction.ACCOUNT_LOCK: AlertSeverity.CRITICAL,
}

ALERT_COOLDOWN_MINUTES = 15
EVENT_ALERT_DEDUP_SECONDS = 5


def maybe_create_alert(db: DBSession, user_id, action: PolicyAction, risk_score: int, reasons: list[str]):
    severity = ACTION_TO_SEVERITY.get(action)
    if severity is None or user_id is None:
        return None

    cooldown_start = datetime.utcnow() - timedelta(minutes=ALERT_COOLDOWN_MINUTES)
    existing_open = db.query(Alert).filter(
        Alert.user_id == user_id,
        Alert.status.in_([AlertStatus.OPEN, AlertStatus.INVESTIGATING]),
        Alert.created_at >= cooldown_start,
    ).first()

    if existing_open:
        return None

    title_map = {
        PolicyAction.STEP_UP_MFA: "Step-up authentication triggered",
        PolicyAction.LIMIT_RESOURCE_ACCESS: "Sensitive resource access restricted",
        PolicyAction.SESSION_REVOCATION: "Possible account compromise \u2014 session revoked",
        PolicyAction.ACCOUNT_LOCK: "Account locked",
    }

    alert = Alert(
        user_id=user_id,
        severity=severity,
        title=title_map.get(action, "Security policy action triggered"),
        evidence="; ".join(reasons),
        risk_score=risk_score,
        recommended_action=action.value,
        status=AlertStatus.OPEN,
    )
    db.add(alert)
    db.commit()
    return alert


def create_event_alert(db: DBSession, event: SecurityEvent, target_username: str = None):
    """
    Immediate per-event alert. Works even when the event isn't tied to a
    real user_id (e.g. a brute-force attempt against a username that
    doesn't exist) -- those attempts are still genuinely suspicious and
    should surface to an admin, tagged with the attempted username instead
    of a real account.
    """
    dedup_start = datetime.utcnow() - timedelta(seconds=EVENT_ALERT_DEDUP_SECONDS)
    dedup_query = db.query(Alert).filter(
        Alert.title == f"Security event detected: {event.event_type.value}",
        Alert.created_at >= dedup_start,
    )
    if event.user_id:
        dedup_query = dedup_query.filter(Alert.user_id == event.user_id)
    else:
        dedup_query = dedup_query.filter(Alert.target_username == target_username)

    if dedup_query.first():
        return None

    alert = Alert(
        user_id=event.user_id,
        target_username=target_username if not event.user_id else None,
        severity=AlertSeverity(event.severity.value),
        title=f"Security event detected: {event.event_type.value}",
        evidence=event.description or f"{event.event_type.value} detected from {event.source_ip or 'unknown source'}",
        risk_score=0,
        recommended_action="Review event",
        status=AlertStatus.OPEN,
    )
    db.add(alert)
    db.commit()
    return alert
