from typing import Any

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from .auth import get_current_claims
from .config import get_settings
from .database import database, initialize_database
from .models import AuthResponse, AuthUser

app = FastAPI(title="Azure MSAL FastAPI Backend", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.on_event("startup")
def startup() -> None:
    initialize_database()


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


@app.post("/auth/signup", response_model=AuthResponse)
def signup(claims: dict[str, Any] = Depends(get_current_claims)) -> AuthResponse:
    user = _user_from_claims(claims)
    created = _upsert_user(user)
    return AuthResponse(status="created" if created else "existing", user=user)


@app.post("/auth/signin", response_model=AuthResponse)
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

    return AuthResponse(
        status="signed-in",
        user=AuthUser(
            subject=row["subject"],
            tenant_id=row["tenant_id"],
            email=row["email"],
            name=row["name"],
        ),
    )


@app.get("/auth/me", response_model=AuthUser)
def current_user(
    claims: dict[str, Any] = Depends(get_current_claims),
) -> AuthUser:
    return _user_from_claims(claims)

