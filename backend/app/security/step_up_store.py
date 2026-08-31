from datetime import datetime, timedelta

# In-memory store: session_id -> verified_until (datetime).
# NOTE: in-memory works for a single-process dev/demo project. A real
# deployment would use Redis so this is shared across multiple server
# instances/restarts.
_verified_sessions: dict[str, datetime] = {}

GRACE_MINUTES = 5


def mark_step_up_verified(session_id: str) -> None:
    _verified_sessions[session_id] = datetime.utcnow() + timedelta(minutes=GRACE_MINUTES)


def is_step_up_verified(session_id: str) -> bool:
    expiry = _verified_sessions.get(session_id)
    if expiry is None:
        return False
    if datetime.utcnow() > expiry:
        del _verified_sessions[session_id]
        return False
    return True
