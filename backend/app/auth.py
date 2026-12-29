from typing import Annotated, Any
import logging

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from .config import get_settings

bearer_scheme = HTTPBearer(auto_error=False)
jwk_clients: dict[str, PyJWKClient] = {}
logger = logging.getLogger(__name__)


def _get_jwk_client(jwks_url: str) -> PyJWKClient:
    if jwks_url not in jwk_clients:
        jwk_clients[jwks_url] = PyJWKClient(jwks_url, cache_keys=True)
    return jwk_clients[jwks_url]


def verify_msal_token(token: str) -> dict[str, Any]:
    settings = get_settings()

    try:
        signing_key = _get_jwk_client(settings.jwks_url).get_signing_key_from_jwt(
            token
        )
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


async def get_current_claims(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(bearer_scheme)
    ],
) -> dict[str, Any]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A Microsoft bearer access token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verify_msal_token(credentials.credentials)

