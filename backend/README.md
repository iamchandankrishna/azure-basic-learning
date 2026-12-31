# FastAPI MSAL backend

This backend verifies Microsoft Entra access tokens issued for personal Microsoft
accounts (`consumers`) and stores local users in Azure Database for PostgreSQL.

## Setup

```powershell
cd backend
winget install --id astral-sh.uv -e
uv sync
Copy-Item .env.example .env
```

Restart Git Bash after installing `uv` so the updated `PATH` is loaded.

Set `AZURE_CLIENT_ID` to the SPA/app-registration client ID. The frontend must
request `api://<AZURE_CLIENT_ID>/access_as_user` as its MSAL scope.
Set `CORS_ORIGINS` to a comma-separated list of frontend origins.
Set `DATABASE_URL` to the Azure PostgreSQL connection string. The URL should
include `sslmode=require`, for example:

```text
postgresql://username:password@server.postgres.database.azure.com:5432/database?sslmode=require
```

Set `BACKEND_JWT_SECRET` to a long, random secret used to issue and verify the
backend's own bearer tokens. Microsoft access tokens are accepted only by
`POST /auth/signup` and `POST /auth/signin`; the backend bearer token returned
by those endpoints is used for `/auth/me` and `/users`.

Generate a 32-byte secret in PowerShell:

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = [byte[]]::new(32)
$rng.GetBytes($bytes)
$rng.Dispose()
[Convert]::ToBase64String($bytes)
```

Copy the generated value into `BACKEND_JWT_SECRET`. The secret must be at least
32 bytes long; a short value is rejected when settings are loaded.

The Azure PostgreSQL server firewall or Entra networking rules must allow the
backend's outbound IP address.

Run:

```powershell
uv run uvicorn app.main:app --reload
```

Run the backend lint check:

```powershell
uv sync --dev
uv run pylint app alembic
```

Check backend formatting with Ruff:

```powershell
uv run ruff format --check app alembic
```

Apply Ruff formatting:

```powershell
uv run ruff format app alembic
```

Run backend tests:

```powershell
uv sync --dev
uv run pytest tests
```

Run tests with the 80% coverage gate:

```powershell
uv run pytest tests --cov=app --cov-report=term-missing --cov-fail-under=80
```

On startup, `initialize_database()` ensures the database named in `DATABASE_URL`
exists, then runs Alembic migrations. The initial migration creates the
`users` table. Existing databases with a `users` table but no Alembic revision
are stamped at the current migration head.

## Basic Alembic commands

Run these commands from the `backend` directory:

```powershell
# Apply all pending migrations
uv run alembic upgrade head

# Show the current database revision
uv run alembic current

# Show migration history
uv run alembic history

# Create a new migration file
uv run alembic revision -m "describe your change"

# Downgrade one revision
uv run alembic downgrade -1

# Stamp the database at the latest migration without running it
uv run alembic stamp head
```

## Authentication flow

1. MSAL redirects the user through Microsoft sign-in/sign-up.
2. The frontend requests the API scope and gets an access token.
3. `POST /auth/signup` verifies the token and creates/upserts the local user.
4. `POST /auth/signin` verifies the token and requires an existing local user.
5. A successful signup or signin returns backend access and refresh tokens.
6. `GET /auth/me` verifies the backend bearer token and returns the local user.
7. `POST /auth/refresh` exchanges the refresh token for a new token pair.
8. `GET /users` verifies the backend bearer token and returns every local account stored by
   signup.

Microsoft signup/signin endpoints require:

```text
Authorization: Bearer <MSAL access token>
```

Backend-protected endpoints require:

```text
Authorization: Bearer <backend access token>
```

The access token expires after `BACKEND_JWT_EXPIRY_MINUTES` (default 15).
The refresh token expires after `BACKEND_REFRESH_TOKEN_EXPIRY_DAYS` (default 1).

The token must have audience `AZURE_API_AUDIENCE` (or `AZURE_CLIENT_ID`), issuer
`AZURE_EXPECTED_ISSUER`, tenant `AZURE_ALLOWED_TENANT_ID`, and scope
`AZURE_REQUIRED_SCOPE`.

