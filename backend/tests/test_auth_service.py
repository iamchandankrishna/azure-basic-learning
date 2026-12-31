"""Tests for authentication account services."""

from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from fastapi import HTTPException

from app.auth import service
from app.models import AuthUser


class FakeCursor:
    """Minimal cursor used by account service tests."""

    def __init__(
        self,
        *,
        rowcount: int = 0,
        row: dict[str, object] | None = None,
    ) -> None:
        self.rowcount = rowcount
        self.row = row

    def fetchone(self) -> dict[str, object] | None:
        """Return the configured row."""
        return self.row


class FakeConnection:
    """Minimal connection recording executed statements."""

    def __init__(self, cursor: FakeCursor) -> None:
        self.cursor = cursor
        self.calls: list[tuple[str, tuple[object, ...] | None]] = []

    def execute(
        self,
        query: str,
        params: tuple[object, ...] | None = None,
    ) -> FakeCursor:
        """Record a statement and return the configured cursor."""
        self.calls.append((query, params))
        return self.cursor


def fake_database(connection: FakeConnection):
    """Create a database context yielding the supplied connection."""

    @contextmanager
    def context() -> Iterator[FakeConnection]:
        yield connection

    return context


def test_user_from_claims_prefers_email_and_username() -> None:
    """Claims build a local account and prefer email over preferred username."""
    user = service.user_from_claims(
        {
            "sub": "subject-1",
            "tid": "tenant-1",
            "email": "email@example.com",
            "preferred_username": "username@example.com",
            "name": "Test User",
        }
    )

    assert user.email == "email@example.com"
    assert user.name == "Test User"


def test_sign_in_user_returns_existing_account(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """An existing subject returns a local account."""
    connection = FakeConnection(
        FakeCursor(
            row={
                "subject": "subject-1",
                "tenant_id": "tenant-1",
                "email": "user@example.com",
                "name": "Test User",
            }
        )
    )
    monkeypatch.setattr(service, "database", fake_database(connection))

    user = service.sign_in_user("subject-1")

    assert user.subject == "subject-1"
    assert user.email == "user@example.com"


def test_sign_in_user_rejects_missing_account(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A missing subject raises a not-found HTTP error."""
    connection = FakeConnection(FakeCursor())
    monkeypatch.setattr(service, "database", fake_database(connection))

    with pytest.raises(HTTPException) as error:
        service.sign_in_user("missing")

    assert error.value.status_code == 404


def test_upsert_user_updates_existing_account(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """An existing subject is updated instead of inserted."""
    connection = FakeConnection(FakeCursor(rowcount=0))
    monkeypatch.setattr(service, "database", fake_database(connection))
    user = AuthUser(
        subject="subject-1",
        tenant_id="tenant-1",
        email="user@example.com",
        name="Test User",
    )

    created = service.upsert_user(user)

    assert created is False
    assert len(connection.calls) == 2
    assert "UPDATE users SET" in connection.calls[1][0]


def test_issue_backend_tokens_delegates(monkeypatch: pytest.MonkeyPatch) -> None:
    """Backend token pair issuance delegates to the security helper."""
    user = AuthUser(
        subject="subject-1",
        tenant_id="tenant-1",
        email=None,
        name=None,
    )
    monkeypatch.setattr(
        service,
        "create_backend_tokens",
        lambda _: ("access-token", "refresh-token"),
    )

    assert service.issue_backend_tokens(user) == (
        "access-token",
        "refresh-token",
    )
