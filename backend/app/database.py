"""PostgreSQL connection and database initialization helpers."""

from contextlib import contextmanager
from pathlib import Path
from typing import Iterator
from urllib.parse import unquote, urlsplit, urlunsplit

import psycopg
from psycopg import sql
from psycopg.rows import dict_row
from alembic import command
from alembic.config import Config

from .config import get_settings


def _connect() -> psycopg.Connection:
    settings = get_settings()
    if not settings.database_url:
        raise RuntimeError(
            "DATABASE_URL is required for Azure Database for PostgreSQL."
        )
    return psycopg.connect(
        settings.database_url,
        row_factory=dict_row,
        sslmode="require",
        connect_timeout=10,
    )


def _maintenance_url(database_url: str) -> str:
    parsed = urlsplit(database_url)
    return urlunsplit(
        (parsed.scheme, parsed.netloc, "/postgres", parsed.query, parsed.fragment)
    )


def _ensure_database_exists(database_url: str) -> None:
    parsed = urlsplit(database_url)
    database_name = unquote(parsed.path.lstrip("/"))
    if not database_name:
        raise RuntimeError("DATABASE_URL must include a database name.")

    if database_name == "postgres":
        return

    maintenance_url = _maintenance_url(database_url)
    with psycopg.connect(
        maintenance_url,
        autocommit=True,
        sslmode="require",
        connect_timeout=10,
    ) as connection:
        exists = connection.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s",
            (database_name,),
        ).fetchone()
        if exists is None:
            connection.execute(
                sql.SQL("CREATE DATABASE {}").format(sql.Identifier(database_name))
            )


def initialize_database() -> None:
    """Ensure the database exists and apply pending Alembic migrations."""
    settings = get_settings()
    if not settings.database_url:
        raise RuntimeError(
            "DATABASE_URL is required for Azure Database for PostgreSQL."
        )

    _ensure_database_exists(settings.database_url)

    alembic_config = Config(
        str(Path(__file__).resolve().parents[1] / "alembic.ini")
    )
    alembic_config.set_main_option(
        "script_location",
        str(Path(__file__).resolve().parents[1] / "alembic"),
    )
    with _connect() as connection:
        users_exists = connection.execute(
            "SELECT to_regclass('public.users') IS NOT NULL AS exists"
        ).fetchone()["exists"]
        version_exists = connection.execute(
            "SELECT to_regclass('public.alembic_version') IS NOT NULL AS exists"
        ).fetchone()["exists"]
        current_revision = None
        if version_exists:
            row = connection.execute(
                "SELECT version_num FROM alembic_version"
            ).fetchone()
            current_revision = row["version_num"] if row else None

    if users_exists and current_revision is None:
        command.stamp(alembic_config, "head")
    else:
        command.upgrade(alembic_config, "head")


@contextmanager
def database() -> Iterator[psycopg.Connection]:
    """Yield a committed database connection and roll back on errors."""
    connection = _connect()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
