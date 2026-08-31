import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Enum, Float, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
import enum

from app.database.database import Base


class EventType(str, enum.Enum):
    BRUTE_FORCE = "BRUTE_FORCE"
    PORT_SCAN = "PORT_SCAN"
    SUSPICIOUS_CONNECTION = "SUSPICIOUS_CONNECTION"
    EXCESSIVE_FAILED_LOGIN = "EXCESSIVE_FAILED_LOGIN"
    ABNORMAL_DATA_TRANSFER = "ABNORMAL_DATA_TRANSFER"
    UNUSUAL_RESOURCE_ACCESS = "UNUSUAL_RESOURCE_ACCESS"
    NEW_DEVICE = "NEW_DEVICE"
    SESSION_ANOMALY = "SESSION_ANOMALY"
    PRIVILEGE_ANOMALY = "PRIVILEGE_ANOMALY"
    UNUSUAL_LOGIN_TIME = "UNUSUAL_LOGIN_TIME"


class EventSeverity(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class SecurityEvent(Base):
    __tablename__ = "security_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(Enum(EventType, values_callable=lambda x: [e.value for e in x]), nullable=False)
    severity = Column(Enum(EventSeverity, values_callable=lambda x: [e.value for e in x]), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    source_ip = Column(String, nullable=True)
    destination_ip = Column(String, nullable=True)
    confidence = Column(Float, default=1.0)
    description = Column(String, nullable=True)
    source = Column(String, default="simulator")
    resolved = Column(Boolean, default=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
