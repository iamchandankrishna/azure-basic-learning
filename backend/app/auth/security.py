"""Microsoft token validation and backend bearer token handling."""

import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from ..config import get_settings
from ..models import AuthUser

bearer_scheme = HTTPBearer(auto_error=False)
jwk_clients: dict[str, PyJWKClient] = {}
logger = logging.getLogger(__name__)
BACKEND_JWT_ISSUER = "azure-basic-learning-backend"
BACKEND_JWT_AUDIENCE = "azure-basic-learning-api"
BACKEND_ACCESS_TOKEN_TYPE = "access"
BACKEND_REFRESH_TOKEN_TYPE = "refresh"


def _get_jwk_client(jwks_url: str) -> PyJWKClient:
    if jwks_url not in jwk_clients:
        jwk_clients[jwks_url] = PyJWKClient(jwks_url, cache_keys=True)
    return jwk_clients[jwks_url]


def verify_msal_token(token: str) -> dict[str, Any]:
    """Validate a Microsoft access token and return its claims."""
    settings = get_settings()

    try:
        signing_key = _get_jwk_client(settings.jwks_url).get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256"],
            audience=[settings.azure_client_id, settings.audience],
            issuer=settings.azure_expected_issuer,
            options={
                "verify_signature": True,
                "verify_exp": True,
                "verify_nbf": True,
                "verify_aud": True,
                "verify_iss": True,
            },
        )
    except (jwt.PyJWTError, ValueError) as error:
        logger.warning("Microsoft access token validation failed: %s", error)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired Microsoft access token: {error}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    if claims.get("tid") != settings.azure_allowed_tenant_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Microsoft access token tenant is not allowed.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    scopes = set(str(claims.get("scp", "")).split())
    if settings.azure_required_scope not in scopes:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Microsoft access token is missing scope "
            f"{settings.azure_required_scope}.",
        )

    if not claims.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Microsoft access token has no subject.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return claims


def _create_backend_token(
    user: AuthUser,
    token_type: str,
    expires_at: datetime,
) -> str:
    """Create a signed backend JWT for a local account."""
    settings = get_settings()
    if not settings.backend_jwt_secret:
        raise RuntimeError(
            "BACKEND_JWT_SECRET is required to issue backend bearer tokens."
        )

    now = datetime.now(UTC)
    payload = {
        "sub": user.subject,
        "tid": user.tenant_id,
        "iat": now,
        "exp": expires_at,
        "type": token_type,
        "iss": BACKEND_JWT_ISSUER,
        "aud": BACKEND_JWT_AUDIENCE,
    }
    return jwt.encode(payload, settings.backend_jwt_secret, algorithm="HS256")


def create_backend_token(user: AuthUser) -> str:
    """Create a 15-minute backend access token by default."""
    settings = get_settings()
    now = datetime.now(UTC)
    return _create_backend_token(
        user,
        BACKEND_ACCESS_TOKEN_TYPE,
        now + timedelta(minutes=settings.backend_jwt_expiry_minutes),
    )


def create_backend_refresh_token(user: AuthUser) -> str:
    """Create a one-day backend refresh token by default."""
    settings = get_settings()
    now = datetime.now(UTC)
    return _create_backend_token(
        user,
        BACKEND_REFRESH_TOKEN_TYPE,
        now + timedelta(days=settings.backend_refresh_token_expiry_days),
    )


def create_backend_tokens(user: AuthUser) -> tuple[str, str]:
    """Create an access/refresh token pair for a local account."""
    return create_backend_token(user), create_backend_refresh_token(user)


def _verify_backend_token(token: str, token_type: str) -> dict[str, Any]:
    """Validate a backend JWT and require its expected type."""
    settings = get_settings()
    if not settings.backend_jwt_secret:
        raise RuntimeError(
            "BACKEND_JWT_SECRET is required to verify backend bearer tokens."
        )

    try:
        claims = jwt.decode(
            token,
            settings.backend_jwt_secret,
            algorithms=["HS256"],
            audience=BACKEND_JWT_AUDIENCE,
            issuer=BACKEND_JWT_ISSUER,
            options={
                "verify_signature": True,
                "verify_exp": True,
                "verify_nbf": True,
                "verify_aud": True,
                "verify_iss": True,
            },
        )
    except (jwt.PyJWTError, ValueError) as error:
        logger.warning("Backend bearer token validation failed: %s", error)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired backend bearer token: {error}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    if claims.get("type") != token_type:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Backend bearer token is not a {token_type} token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not claims.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Backend bearer token has no subject.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return claims


def verify_backend_token(token: str) -> dict[str, Any]:
    """Validate a backend access token and return its claims."""
    return _verify_backend_token(token, BACKEND_ACCESS_TOKEN_TYPE)


def verify_backend_refresh_token(token: str) -> dict[str, Any]:
    """Validate a backend refresh token and return its claims."""
    return _verify_backend_token(token, BACKEND_REFRESH_TOKEN_TYPE)


async def get_current_claims(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> dict[str, Any]:
    """Resolve a Microsoft bearer token from the request."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A Microsoft bearer access token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verify_msal_token(credentials.credentials)


async def get_current_backend_claims(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> dict[str, Any]:
    """Resolve a backend bearer token from the request."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A backend bearer access token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verify_backend_token(credentials.credentials)
