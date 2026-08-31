from fastapi import APIRouter, Depends

from app.models.user import User
from app.security.dependencies import get_current_user, require_role

router = APIRouter(prefix="/resources", tags=["resources"])


@router.get("/public")
def get_public_resource(current_user: User = Depends(get_current_user)):
    return {"resource": "Public Documentation", "sensitivity": "PUBLIC", "accessed_by": current_user.username}


@router.get("/internal")
def get_internal_resource(current_user: User = Depends(get_current_user)):
    return {"resource": "Internal Dashboard", "sensitivity": "INTERNAL", "accessed_by": current_user.username}


@router.get("/confidential")
def get_confidential_resource(current_user: User = Depends(require_role("admin", "user"))):
    return {"resource": "Customer Database", "sensitivity": "CONFIDENTIAL", "accessed_by": current_user.username}


@router.get("/restricted")
def get_restricted_resource(current_user: User = Depends(require_role("admin"))):
    return {"resource": "Financial Reports", "sensitivity": "RESTRICTED", "accessed_by": current_user.username}
