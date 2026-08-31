from datetime import datetime, timedelta
from sqlalchemy.orm import Session as DBSession

from app.models.security_event import SecurityEvent, EventType, EventSeverity

EVENT_RISK_WEIGHTS = {
    EventType.BRUTE_FORCE: 20,
    EventType.PORT_SCAN: 30,
    EventType.SUSPICIOUS_CONNECTION: 15,
    EventType.EXCESSIVE_FAILED_LOGIN: 15,
    EventType.ABNORMAL_DATA_TRANSFER: 25,
    EventType.UNUSUAL_RESOURCE_ACCESS: 18,
    EventType.NEW_DEVICE: 15,
    EventType.SESSION_ANOMALY: 20,
    EventType.PRIVILEGE_ANOMALY: 15,
    EventType.UNUSUAL_LOGIN_TIME: 10,
}

RISK_WINDOW_MINUTES = 60


def calculate_risk_score(db: DBSession, user_id) -> dict:
    window_start = datetime.utcnow() - timedelta(minutes=RISK_WINDOW_MINUTES)

    recent_events = db.query(SecurityEvent).filter(
        SecurityEvent.user_id == user_id,
        SecurityEvent.timestamp >= window_start,
        SecurityEvent.resolved == False,
    ).all()

    total_risk = 0
    contributors = []

    for event in recent_events:
        weight = EVENT_RISK_WEIGHTS.get(event.event_type, 5)
        contribution = round(weight * event.confidence)
        total_risk += contribution
        contributors.append({
            "event_type": event.event_type.value,
            "severity": event.severity.value,
            "contribution": contribution,
            "timestamp": event.timestamp,
        })

    total_risk = min(total_risk, 100)
    trust_score = 100 - total_risk

    return {
        "risk_score": total_risk,
        "trust_score": trust_score,
        "contributors": contributors,
        "window_minutes": RISK_WINDOW_MINUTES,
    }
