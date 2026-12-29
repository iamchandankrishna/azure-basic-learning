from typing import Any

from fastapi import APIRouter, Depends

from ..auth import get_current_backend_claims
from ..database import database
from ..models import AuthUser

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[AuthUser])
def list_users(
    claims: dict[str, Any] = Depends(get_current_backend_claims),
) -> list[AuthUser]:
    with database() as connection:
        rows = connection.execute(
            """
            SELECT subject, tenant_id, email, name
            FROM users
            ORDER BY created_at ASC
            """
        ).fetchall()

    return [
        AuthUser(
            subject=row["subject"],
            tenant_id=row["tenant_id"],
            email=row["email"],
            name=row["name"],
        )
        for row in rows
    ]
