"""Application settings loaded from environment variables."""

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


PERSONAL_ACCOUNT_TENANT_ID = "9188040d-6c67-4c5b-b112-36a304b66dad"
PERSONAL_ACCOUNT_ISSUER = (
    f"https://login.microsoftonline.com/{PERSONAL_ACCOUNT_TENANT_ID}/v2.0"
)


class Settings(BaseSettings):
    """Environment-backed settings for the FastAPI backend."""
    azure_client_id: str
    azure_api_audience: str | None = None
    azure_tenant_id: str = "consumers"
    azure_expected_issuer: str = PERSONAL_ACCOUNT_ISSUER
    azure_allowed_tenant_id: str = PERSONAL_ACCOUNT_TENANT_ID
    azure_required_scope: str = "access_as_user"
    backend_jwt_secret: str = ""
    backend_jwt_expiry_minutes: int = 30
    database_url: str = ""
    cors_origins: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("backend_jwt_secret")
    @classmethod
    def validate_backend_jwt_secret(cls, value: str) -> str:
        """Reject backend JWT secrets shorter than 32 bytes."""
        if value and len(value.encode("utf-8")) < 32:
            raise ValueError(
                "BACKEND_JWT_SECRET must be at least 32 bytes long."
            )
        return value

    @property
    def audience(self) -> str:
        """Return the configured API audience."""
        return self.azure_api_audience or self.azure_client_id

    @property
    def jwks_url(self) -> str:
        """Return the Microsoft JWKS discovery URL."""
        return (
            "https://login.microsoftonline.com/"
            f"{self.azure_tenant_id}/discovery/v2.0/keys"
        )

    @property
    def allowed_origins(self) -> list[str]:
        """Return configured CORS origins."""
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return the cached application settings."""
    return Settings()
