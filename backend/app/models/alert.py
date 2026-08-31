import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Enum, Integer, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
import enum

from app.database.database import Base


class AlertSeverity(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class AlertStatus(str, enum.Enum):
    OPEN = "OPEN"
    INVESTIGATING = "INVESTIGATING"
    RESOLVED = "RESOLVED"
    FALSE_POSITIVE = "FALSE_POSITIVE"


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    target_username = Column(String, nullable=True)
    severity = Column(Enum(AlertSeverity, values_callable=lambda x: [e.value for e in x]), nullable=False)
    title = Column(String, nullable=False)
    evidence = Column(Text, nullable=True)
    risk_score = Column(Integer, nullable=False)
    recommended_action = Column(String, nullable=False)
    status = Column(Enum(AlertStatus, values_callable=lambda x: [e.value for e in x]), default=AlertStatus.OPEN)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
