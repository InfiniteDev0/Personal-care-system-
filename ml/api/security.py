"""
The staff-only door: every AI endpoint needs the header  X-API-Key: <ML_API_KEY from .env>.

Only the Java app knows the key, so shoppers can't call the AI directly.
(/health stays open so anyone can check the server is up.)
"""
import os
import secrets

from fastapi import HTTPException, Security
from fastapi.security import APIKeyHeader

API_KEY_HEADER = APIKeyHeader(name="X-API-Key", auto_error=False, description="The ML_API_KEY value from .env")


def require_api_key(key: str | None = Security(API_KEY_HEADER)) -> None:
    expected = os.getenv("ML_API_KEY")
    if not expected or expected == "change-me":
        raise HTTPException(503, "ML_API_KEY is not set in .env, so the AI endpoints are locked.")
    # compare_digest takes the same time whether the first or last letter is wrong (no timing hints)
    if not key or not secrets.compare_digest(key.encode(), expected.encode()):
        raise HTTPException(401, "Missing or wrong X-API-Key header.")
