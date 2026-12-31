"""Tests for PostgreSQL connection helpers."""

from contextlib import contextmanager
from typing import Iterator

import pytest

from app import database
from app.config import Settings


class FakeCursor:
    """Minimal cursor used by database helper tests."""

    def __init__(self, row: object = None) -> None:
        self.row = row

    def fetchone(self) -> object:
        """Return the configured row."""
        return self.row


class FakeConnection:
    """Minimal connection recording statements."""

    def __init__(self, rows: list[object] | None = None) -> None:
        self.rows = iter(rows or [])
        self.calls: list[tuple[str, tuple[object, ...] | None]] = []
        self.committed = False
        self.rolled_back = False
        self.closed = False

    def execute(
        self,
        query: str,
        params: tuple[object, ...] | None = None,
    ) -> FakeCursor:
        """Record a statement and return a cursor."""
        self.calls.append((query, params))
        return FakeCursor(next(self.rows, None))

    def commit(self) -> None:
        """Record a commit."""
        self.committed = True

    def rollback(self) -> None:
        """Record a rollback."""
        self.rolled_back = True

    def close(self) -> None:
        """Record a close."""
        self.closed = True

    def __enter__(self) -> "FakeConnection":
        return self

    def __exit__(self, *_args: object) -> None:
        return None


def test_connect_requires_database_url(monkeypatch: pytest.MonkeyPatch) -> None:
    """Connection creation requires DATABASE_URL."""
    monkeypatch.setattr(
        database,
        "get_settings",
        lambda: Settings(azure_client_id="client-id", database_url=""),
    )

    with pytest.raises(RuntimeError, match="DATABASE_URL is required"):
        database._connect()


def test_connect_and_maintenance_url(monkeypatch: pytest.MonkeyPatch) -> None:
    """Connection creation uses the configured URL and maintenance URL."""
    settings = Settings(
        azure_client_id="client-id",
        database_url="postgresql://user:pass@host:5432/app?sslmode=require",
    )
    monkeypatch.setattr(database, "get_settings", lambda: settings)
    connection = FakeConnection()
    monkeypatch.setattr(database.psycopg, "connect", lambda *_, **__: connection)

    assert database._connect() is connection
    assert database._maintenance_url(settings.database_url) == (
        "postgresql://user:pass@host:5432/postgres?sslmode=require"
    )


def test_ensure_database_requires_name() -> None:
    """Database creation requires a database name."""
    with pytest.raises(RuntimeError, match="must include a database name"):
        database._ensure_database_exists("postgresql://host/")


def test_ensure_database_skips_postgres() -> None:
    """The postgres maintenance database is never created."""
    database._ensure_database_exists("postgresql://host/postgres")


def test_ensure_database_creates_missing_database(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A missing application database is created."""
    connection = FakeConnection([None])
    monkeypatch.setattr(database.psycopg, "connect", lambda *_, **__: connection)

    database._ensure_database_exists("postgresql://host/app")

    assert len(connection.calls) == 2
    assert "CREATE DATABASE" in str(connection.calls[1][0])


def test_initialize_database_upgrades(monkeypatch: pytest.MonkeyPatch) -> None:
    """Database initialization upgrades when no revision exists."""
    settings = Settings(
        azure_client_id="client-id",
        database_url="postgresql://host/app",
    )
    connection = FakeConnection([{"exists": False}, {"exists": False}])
    monkeypatch.setattr(database, "get_settings", lambda: settings)
    monkeypatch.setattr(database, "_ensure_database_exists", lambda _: None)
    monkeypatch.setattr(database, "_connect", lambda: connection)
    upgraded = False

    def upgrade(*_args: object) -> None:
        nonlocal upgraded
        upgraded = True

    monkeypatch.setattr(database.command, "upgrade", upgrade)

    database.initialize_database()

    assert upgraded is True


def test_initialize_database_stamps_existing_users(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Existing users without a revision are stamped at head."""
    settings = Settings(
        azure_client_id="client-id",
        database_url="postgresql://host/app",
    )
    connection = FakeConnection([{"exists": True}, {"exists": False}])
    monkeypatch.setattr(database, "get_settings", lambda: settings)
    monkeypatch.setattr(database, "_ensure_database_exists", lambda _: None)
    monkeypatch.setattr(database, "_connect", lambda: connection)
    stamped = False

    def stamp(*_args: object) -> None:
        nonlocal stamped
        stamped = True

    monkeypatch.setattr(database.command, "stamp", stamp)

    database.initialize_database()

    assert stamped is True


def test_database_context_commits(monkeypatch: pytest.MonkeyPatch) -> None:
    """Database context commits and closes a successful connection."""
    connection = FakeConnection()
    monkeypatch.setattr(database, "_connect", lambda: connection)

    with database.database() as yielded:
        assert yielded is connection

    assert connection.committed is True
    assert connection.closed is True


def test_database_context_rolls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    """Database context rolls back and closes on errors."""
    connection = FakeConnection()
    monkeypatch.setattr(database, "_connect", lambda: connection)

    with pytest.raises(ValueError):
        with database.database():
            raise ValueError("failure")

    assert connection.rolled_back is True
    assert connection.closed is True
