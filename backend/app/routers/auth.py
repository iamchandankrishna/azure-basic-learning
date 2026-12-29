from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import (
    create_backend_token,
    get_current_backend_claims,
    get_current_claims,
)
from ..database import database
from ..models import AuthResponse, AuthUser

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_from_claims(claims: dict[str, Any]) -> AuthUser:
    return AuthUser(
        subject=str(claims["sub"]),
        tenant_id=str(claims["tid"]),
        email=claims.get("email") or claims.get("preferred_username"),
        name=claims.get("name"),
    )


def _upsert_user(user: AuthUser) -> bool:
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


def _auth_response(status_value: str, user: AuthUser) -> AuthResponse:
    return AuthResponse(
        status=status_value,
        user=user,
        access_token=create_backend_token(user),
    )


@router.post("/signup", response_model=AuthResponse)
def signup(claims: dict[str, Any] = Depends(get_current_claims)) -> AuthResponse:
    user = _user_from_claims(claims)
    created = _upsert_user(user)
    return _auth_response("created" if created else "existing", user)


@router.post("/signin", response_model=AuthResponse)
def signin(claims: dict[str, Any] = Depends(get_current_claims)) -> AuthResponse:
    subject = str(claims["sub"])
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

    user = AuthUser(
        subject=row["subject"],
        tenant_id=row["tenant_id"],
        email=row["email"],
        name=row["name"],
    )
    return _auth_response("signed-in", user)


@router.get("/me", response_model=AuthUser)
def current_user(
    claims: dict[str, Any] = Depends(get_current_backend_claims),
) -> AuthUser:
    subject = str(claims["sub"])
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
