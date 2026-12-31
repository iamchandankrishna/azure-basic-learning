"""Tests for application health and startup helpers."""

import pytest

from app import main


def test_health_endpoints() -> None:
    """Root and health endpoints return their expected status."""
    assert main.server_running()["status"] == "running"
    assert main.health() == {"status": "healthy"}


def test_startup_initializes_database(monkeypatch: pytest.MonkeyPatch) -> None:
    """Application startup invokes database initialization."""
    initialized = False

    def initialize_database() -> None:
        nonlocal initialized
        initialized = True

    monkeypatch.setattr(main, "initialize_database", initialize_database)

    main.startup()

    assert initialized is True
