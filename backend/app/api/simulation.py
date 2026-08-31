from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.models.security_event import SecurityEvent, EventType, EventSeverity
from app.schemas.event import SimulatedEvent
from app.security.dependencies import require_role
from app.policy.evaluate import evaluate_and_alert

router = APIRouter(prefix="/simulation", tags=["simulation"])


@router.post("/events")
def create_simulated_event(
    event_in: SimulatedEvent,
    db: DBSession = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    if event_in.event_type not in EventType.__members__:
        raise HTTPException(status_code=400, detail=f"Invalid event_type. Must be one of {list(EventType.__members__)}")
    if event_in.severity not in EventSeverity.__members__:
        raise HTTPException(status_code=400, detail=f"Invalid severity. Must be one of {list(EventSeverity.__members__)}")

    event = SecurityEvent(
        event_type=EventType[event_in.event_type],
        severity=EventSeverity[event_in.severity],
        user_id=event_in.user_id,
        source_ip=event_in.source_ip,
        destination_ip=event_in.destination_ip,
        confidence=event_in.confidence,
        description=event_in.description or f"Simulated {event_in.event_type} event",
        source="simulator",
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    evaluate_and_alert(db, event_in.user_id, triggering_event=event)

    return {
        "id": str(event.id),
        "event_type": event.event_type.value,
        "severity": event.severity.value,
        "user_id": str(event.user_id),
        "timestamp": event.timestamp,
        "status": "Event ingested",
    }


@router.get("/events")
def list_events(db: DBSession = Depends(get_db), current_user: User = Depends(require_role("admin"))):
    events = db.query(SecurityEvent).order_by(SecurityEvent.timestamp.desc()).limit(50).all()
    return [
        {
            "id": str(e.id),
            "event_type": e.event_type.value,
            "severity": e.severity.value,
            "user_id": str(e.user_id) if e.user_id else None,
            "source_ip": e.source_ip,
            "confidence": e.confidence,
            "source": e.source,
            "resolved": e.resolved,
            "timestamp": e.timestamp,
        }
        for e in events
    ]
