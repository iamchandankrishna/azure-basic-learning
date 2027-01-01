"""FastAPI routes for local user accounts."""

from typing import Any

from fastapi import APIRouter, Depends

from ..auth.security import get_current_backend_claims
from ..models import AuthUser
from .service import list_local_users

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[AuthUser])
def list_users(
    _claims: dict[str, Any] = Depends(get_current_backend_claims),
) -> list[AuthUser]:
    """Return every local account."""
    return list_local_users()
