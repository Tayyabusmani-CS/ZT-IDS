import uuid
from typing import Optional
from pydantic import BaseModel


class SimulatedEvent(BaseModel):
    event_type: str
    severity: str
    user_id: uuid.UUID
    source_ip: Optional[str] = "10.0.0.15"
    destination_ip: Optional[str] = "10.0.0.20"
    confidence: Optional[float] = 0.9
    description: Optional[str] = None
