"""Pydantic models shared by authentication and user routes."""

from pydantic import BaseModel


class AuthUser(BaseModel):
    """A local account associated with a Microsoft subject."""

    subject: str
    tenant_id: str
    email: str | None
    name: str | None


class AuthResponse(BaseModel):
    """Authentication response containing a local account and bearer token."""

    status: str
    user: AuthUser
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    """Refresh-token request body."""

    refresh_token: str
