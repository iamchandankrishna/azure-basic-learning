"""Local account query helpers."""

from ..database import database
from ..models import AuthUser


def list_local_users() -> list[AuthUser]:
    """Return all local accounts ordered by creation time."""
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
