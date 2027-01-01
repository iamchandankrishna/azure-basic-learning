"""FastAPI application setup and health endpoints."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import initialize_database
from .auth.router import router as auth_router
from .users.router import router as users_router

app = FastAPI(title="Azure MSAL FastAPI Backend", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.on_event("startup")
def startup() -> None:
    """Initialize the PostgreSQL database during application startup."""
    initialize_database()


@app.get("/")
def server_running() -> dict[str, str]:
    """Return the server running status."""
    return {"status": "running", "message": "Server is running"}


@app.get("/health")
def health() -> dict[str, str]:
    """Return the application health status."""
    return {"status": "healthy"}


app.include_router(auth_router)
app.include_router(users_router)
