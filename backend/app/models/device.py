import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Enum, Integer, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.database.database import Base


class DeviceStatus(str, enum.Enum):
    KNOWN = "known"
    NEW = "new"
    SUSPICIOUS = "suspicious"
    BLOCKED = "blocked"


class Device(Base):
    __tablename__ = "devices"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    device_fingerprint = Column(String, nullable=False, index=True)
    device_name = Column(String, nullable=True)
    os_info = Column(String, nullable=True)
    browser_info = Column(String, nullable=True)
    status = Column(Enum(DeviceStatus, values_callable=lambda x: [e.value for e in x]), default=DeviceStatus.NEW)
    first_seen = Column(DateTime, default=datetime.utcnow)
    last_seen = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    session_count = Column(Integer, default=0)
    suspicious_activity_count = Column(Integer, default=0)

    sessions = relationship("Session", back_populates="device")
