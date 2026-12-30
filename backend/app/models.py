from pydantic import BaseModel


class AuthUser(BaseModel):
    subject: str
    tenant_id: str
    email: str | None
    name: str | None


class AuthResponse(BaseModel):
    status: str
    user: AuthUser
    access_token: str
    token_type: str = "bearer"

