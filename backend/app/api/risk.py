from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as DBSession

from app.database.database import get_db
from app.models.user import User
from app.security.dependencies import get_current_user
from app.policy.risk_engine import calculate_risk_score

router = APIRouter(prefix="/risk", tags=["risk"])


@router.get("/me")
def get_my_risk(current_user: User = Depends(get_current_user), db: DBSession = Depends(get_db)):
    result = calculate_risk_score(db, current_user.id)
    return {
        "user_id": str(current_user.id),
        "username": current_user.username,
        "role": current_user.role.value,
        **result,
    }
