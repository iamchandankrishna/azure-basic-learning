"""Tests for local user query services."""

from collections.abc import Iterator
from contextlib import contextmanager

import pytest

from app.users import service


class FakeCursor:
    """Minimal cursor returning configured rows."""

    def __init__(self, rows: list[dict[str, object]]) -> None:
        self.rows = rows

    def fetchall(self) -> list[dict[str, object]]:
        """Return configured rows."""
        return self.rows


class FakeConnection:
    """Minimal connection returning configured rows."""

    def __init__(self, rows: list[dict[str, object]]) -> None:
        self.cursor = FakeCursor(rows)

    def execute(self, _query: str) -> FakeCursor:
        """Return the configured cursor."""
        return self.cursor


def test_list_local_users_returns_models(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Database rows are converted into local account models."""
    connection = FakeConnection(
        [
            {
                "subject": "subject-1",
                "tenant_id": "tenant-1",
                "email": "one@example.com",
                "name": "One",
            },
            {
                "subject": "subject-2",
                "tenant_id": "tenant-2",
                "email": None,
                "name": None,
            },
        ]
    )

    @contextmanager
    def fake_database() -> Iterator[FakeConnection]:
        yield connection

    monkeypatch.setattr(service, "database", fake_database)

    users = service.list_local_users()

    assert [user.subject for user in users] == ["subject-1", "subject-2"]
    assert users[1].email is None
