"""Local account persistence and backend token issuance."""

from typing import Any

from fastapi import HTTPException, status

from ..database import database
from ..models import AuthUser
from .security import create_backend_tokens


def user_from_claims(claims: dict[str, Any]) -> AuthUser:
    """Build a local account model from Microsoft token claims."""
    return AuthUser(
        subject=str(claims["sub"]),
        tenant_id=str(claims["tid"]),
        email=claims.get("email") or claims.get("preferred_username"),
        name=claims.get("name"),
    )


def upsert_user(user: AuthUser) -> bool:
    """Create a local account or update an existing account."""
    with database() as connection:
        cursor = connection.execute(
            """
            INSERT INTO users (subject, tenant_id, email, name)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT(subject) DO NOTHING
            """,
            (user.subject, user.tenant_id, user.email, user.name),
        )
        created = cursor.rowcount == 1
        if not created:
            connection.execute(
                """
                UPDATE users SET
                    tenant_id = %s,
                    email = %s,
                    name = %s,
                    updated_at = CURRENT_TIMESTAMP
                WHERE subject = %s
                """,
                (user.tenant_id, user.email, user.name, user.subject),
            )
        return created


def sign_in_user(subject: str) -> AuthUser:
    """Return an existing local account for a Microsoft subject."""
    with database() as connection:
        row = connection.execute(
            "SELECT subject, tenant_id, email, name FROM users WHERE subject = %s",
            (subject,),
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No local account exists. Call /auth/signup first.",
        )

    return AuthUser(
        subject=row["subject"],
        tenant_id=row["tenant_id"],
        email=row["email"],
        name=row["name"],
    )


def get_local_user(subject: str) -> AuthUser:
    """Return a local account for a backend bearer subject."""
    with database() as connection:
        row = connection.execute(
            "SELECT subject, tenant_id, email, name FROM users WHERE subject = %s",
            (subject,),
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No local account exists for this backend bearer token.",
        )

    return AuthUser(
        subject=row["subject"],
        tenant_id=row["tenant_id"],
        email=row["email"],
        name=row["name"],
    )


def issue_backend_tokens(user: AuthUser) -> tuple[str, str]:
    """Issue a backend access/refresh token pair for a local account."""
    return create_backend_tokens(user)
