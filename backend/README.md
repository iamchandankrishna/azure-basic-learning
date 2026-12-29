# FastAPI MSAL backend

This backend verifies Microsoft Entra access tokens issued for personal Microsoft
accounts (`consumers`) and stores local users in Azure Database for PostgreSQL.

## Setup

```powershell
cd backend
python -m pip install uv
python -m uv sync
Copy-Item .env.example .env
```

Set `AZURE_CLIENT_ID` to the SPA/app-registration client ID. The frontend must
request `api://<AZURE_CLIENT_ID>/access_as_user` as its MSAL scope.
Set `CORS_ORIGINS` to a comma-separated list of frontend origins.
Set `DATABASE_URL` to the Azure PostgreSQL connection string. The URL should
include `sslmode=require`, for example:

```text
postgresql://username:password@server.postgres.database.azure.com:5432/database?sslmode=require
```

The Azure PostgreSQL server firewall or Entra networking rules must allow the
backend's outbound IP address.

Run:

```powershell
python -m uv run uvicorn app.main:app --reload
```

On startup, `bootstrap_database()` ensures the database named in `DATABASE_URL`
exists, then runs Alembic migrations. The initial migration creates the
`users` table. Existing databases with a `users` table but no Alembic revision
are stamped at the current migration head.

## Basic Alembic commands

Run these commands from the `backend` directory:

```powershell
# Apply all pending migrations
python -m uv run alembic upgrade head

# Show the current database revision
python -m uv run alembic current

# Show migration history
python -m uv run alembic history

# Create a new migration file
python -m uv run alembic revision -m "describe your change"

# Downgrade one revision
python -m uv run alembic downgrade -1

# Stamp the database at the latest migration without running it
python -m uv run alembic stamp head
```

## Authentication flow

1. MSAL redirects the user through Microsoft sign-in/sign-up.
2. The frontend requests the API scope and gets an access token.
3. `POST /auth/signup` verifies the token and creates/upserts the local user.
4. `POST /auth/signin` verifies the token and requires an existing local user.
5. `GET /auth/me` verifies the token and returns token claims as a user.
6. `GET /users` verifies the token and returns every local account stored by
   signup.

All protected endpoints require:

```text
Authorization: Bearer <MSAL access token>
```

The token must have audience `AZURE_API_AUDIENCE` (or `AZURE_CLIENT_ID`), issuer
`AZURE_EXPECTED_ISSUER`, tenant `AZURE_ALLOWED_TENANT_ID`, and scope
`AZURE_REQUIRED_SCOPE`.

