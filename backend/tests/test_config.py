"""Tests for backend settings."""

from pydantic import ValidationError

from app.config import Settings


def test_settings_properties() -> None:
    """Settings expose audience, JWKS URL, and normalized CORS origins."""
    settings = Settings(
        azure_client_id="client-id",
        azure_api_audience="api://client-id",
        azure_tenant_id="tenant-id",
        cors_origins=" https://one.example , ,https://two.example ",
    )

    assert settings.audience == "api://client-id"
    assert settings.jwks_url == (
        "https://login.microsoftonline.com/tenant-id/discovery/v2.0/keys"
    )
    assert settings.allowed_origins == [
        "https://one.example",
        "https://two.example",
    ]
    assert settings.backend_jwt_expiry_minutes == 15
    assert settings.backend_refresh_token_expiry_days == 1


def test_settings_reject_short_backend_secret() -> None:
    """A configured backend secret must contain at least 32 bytes."""
    try:
        Settings(azure_client_id="client-id", backend_jwt_secret="short")
    except ValidationError as error:
        assert "at least 32 bytes" in str(error)
    else:
        raise AssertionError("Settings accepted a short backend JWT secret.")
