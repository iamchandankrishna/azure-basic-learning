"""FastAPI routes for Microsoft sign-in and backend bearer tokens."""

from typing import Any

from fastapi import APIRouter, Depends

from ..models import AuthResponse, AuthUser, RefreshRequest
from .security import (
    get_current_backend_claims,
    get_current_claims,
    verify_backend_refresh_token,
)
from .service import (
    get_local_user,
    issue_backend_tokens,
    sign_in_user,
    upsert_user,
    user_from_claims,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=AuthResponse)
def signup(claims: dict[str, Any] = Depends(get_current_claims)) -> AuthResponse:
    """Create or update the local account and issue a backend token."""
    user = user_from_claims(claims)
    created = upsert_user(user)
    access_token, refresh_token = issue_backend_tokens(user)
    return AuthResponse(
        status="created" if created else "existing",
        user=user,
        access_token=access_token,
        refresh_token=refresh_token,
    )


@router.post("/signin", response_model=AuthResponse)
def signin(claims: dict[str, Any] = Depends(get_current_claims)) -> AuthResponse:
    """Sign in an existing local account and issue a backend token."""
    user = sign_in_user(str(claims["sub"]))
    access_token, refresh_token = issue_backend_tokens(user)
    return AuthResponse(
        status="signed-in",
        user=user,
        access_token=access_token,
        refresh_token=refresh_token,
    )


@router.get("/me", response_model=AuthUser)
def current_user(
    claims: dict[str, Any] = Depends(get_current_backend_claims),
) -> AuthUser:
    """Return the local account represented by a backend bearer token."""
    return get_local_user(str(claims["sub"]))


@router.post("/refresh", response_model=AuthResponse)
def refresh(request: RefreshRequest) -> AuthResponse:
    """Exchange a refresh token for a new access/refresh token pair."""
    claims = verify_backend_refresh_token(request.refresh_token)
    user = get_local_user(str(claims["sub"]))
    access_token, refresh_token = issue_backend_tokens(user)
    return AuthResponse(
        status="refreshed",
        user=user,
        access_token=access_token,
        refresh_token=refresh_token,
    )
