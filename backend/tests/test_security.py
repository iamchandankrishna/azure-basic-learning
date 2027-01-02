"""Tests for backend bearer token handling."""

import asyncio

import pytest
import jwt
from fastapi import HTTPException

from app.auth import security
from app.config import Settings
from app.models import AuthUser


def test_backend_token_round_trip(monkeypatch: pytest.MonkeyPatch) -> None:
    """A created backend token can be verified and returns the subject."""
    settings = Settings(
        azure_client_id="client-id",
        backend_jwt_secret="a" * 32,
    )
    monkeypatch.setattr(security, "get_settings", lambda: settings)
    user = AuthUser(
        subject="subject-1",
        tenant_id="tenant-1",
        email="user@example.com",
        name="User",
    )

    token = security.create_backend_token(user)
    claims = security.verify_backend_token(token)

    assert claims["sub"] == "subject-1"
    assert claims["tid"] == "tenant-1"


def test_backend_token_rejects_invalid_token(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """An invalid backend token raises an unauthorized HTTP error."""
    settings = Settings(
        azure_client_id="client-id",
        backend_jwt_secret="a" * 32,
    )
    monkeypatch.setattr(security, "get_settings", lambda: settings)

    with pytest.raises(HTTPException) as error:
        security.verify_backend_token("not-a-token")

    assert error.value.status_code == 401


def test_backend_token_requires_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    """Backend token creation requires a configured secret."""
    settings = Settings(azure_client_id="client-id", backend_jwt_secret="")
    monkeypatch.setattr(security, "get_settings", lambda: settings)
    user = AuthUser(
        subject="subject-1",
        tenant_id="tenant-1",
        email=None,
        name=None,
    )

    with pytest.raises(RuntimeError, match="BACKEND_JWT_SECRET is required"):
        security.create_backend_token(user)


def test_current_claims_requires_bearer_credentials() -> None:
    """Microsoft claims resolution rejects a missing bearer credential."""
    with pytest.raises(HTTPException) as error:
        asyncio.run(security.get_current_claims(None))

    assert error.value.status_code == 401


def test_current_backend_claims_requires_bearer_credentials() -> None:
    """Backend claims resolution rejects a missing bearer credential."""
    with pytest.raises(HTTPException) as error:
        asyncio.run(security.get_current_backend_claims(None))

    assert error.value.status_code == 401


def test_jwk_client_is_cached(monkeypatch: pytest.MonkeyPatch) -> None:
    """JWKS clients are created once per URL."""
    created = []

    class FakeClient:
        """Minimal JWKS client."""

        def __init__(self, url: str, cache_keys: bool) -> None:
            created.append((url, cache_keys))

    monkeypatch.setattr(security, "PyJWKClient", FakeClient)
    security.jwk_clients.clear()

    first = security._get_jwk_client("https://example.com/keys")
    second = security._get_jwk_client("https://example.com/keys")

    assert first is second
    assert created == [("https://example.com/keys", True)]


def test_verify_msal_token_success(monkeypatch: pytest.MonkeyPatch) -> None:
    """A valid Microsoft token returns decoded claims."""
    settings = Settings(
        azure_client_id="client-id",
        azure_allowed_tenant_id="tenant-1",
        azure_required_scope="access_as_user",
    )
    monkeypatch.setattr(security, "get_settings", lambda: settings)

    class FakeClient:
        """Minimal signing-key client."""

        def get_signing_key_from_jwt(self, _token: str) -> object:
            return type("Key", (), {"key": "key"})()

    monkeypatch.setattr(security, "_get_jwk_client", lambda _: FakeClient())
    monkeypatch.setattr(
        security.jwt,
        "decode",
        lambda *_args, **_kwargs: {
            "sub": "subject-1",
            "tid": "tenant-1",
            "scp": "access_as_user",
        },
    )

    claims = security.verify_msal_token("token")

    assert claims["sub"] == "subject-1"


@pytest.mark.parametrize(
    ("claims", "status_code"),
    [
        ({"sub": "subject-1", "tid": "other", "scp": "access_as_user"}, 401),
        ({"sub": "subject-1", "tid": "tenant-1", "scp": "other"}, 403),
        ({"tid": "tenant-1", "scp": "access_as_user"}, 401),
    ],
)
def test_verify_msal_token_rejects_claims(
    monkeypatch: pytest.MonkeyPatch,
    claims: dict[str, str],
    status_code: int,
) -> None:
    """Microsoft claims reject tenant, scope, and subject errors."""
    settings = Settings(
        azure_client_id="client-id",
        azure_allowed_tenant_id="tenant-1",
    )
    monkeypatch.setattr(security, "get_settings", lambda: settings)

    class FakeClient:
        """Minimal signing-key client."""

        def get_signing_key_from_jwt(self, _token: str) -> object:
            return type("Key", (), {"key": "key"})()

    monkeypatch.setattr(security, "_get_jwk_client", lambda _: FakeClient())
    monkeypatch.setattr(security.jwt, "decode", lambda *_args, **_kwargs: claims)

    with pytest.raises(HTTPException) as error:
        security.verify_msal_token("token")

    assert error.value.status_code == status_code


def test_verify_msal_token_rejects_decode_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Microsoft decode errors become unauthorized HTTP errors."""
    settings = Settings(azure_client_id="client-id")
    monkeypatch.setattr(security, "get_settings", lambda: settings)
    monkeypatch.setattr(
        security,
        "_get_jwk_client",
        lambda _: type(
            "Client",
            (),
            {
                "get_signing_key_from_jwt": lambda *_args: type(
                    "Key", (), {"key": "key"}
                )()
            },
        )(),
    )

    def decode_error(*_args: object, **_kwargs: object) -> None:
        raise jwt.PyJWTError("bad token")

    monkeypatch.setattr(security.jwt, "decode", decode_error)

    with pytest.raises(HTTPException) as error:
        security.verify_msal_token("token")

    assert error.value.status_code == 401
