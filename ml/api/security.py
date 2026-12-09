"""
The staff-only door: only the Java API may call the AI endpoints, and it proves it on every request.

It sends ONE header, built with ML_API_KEY from .env (the key itself never leaves the server):

    X-Dewlane-Auth: t=<unix seconds>,v1=<hex HMAC-SHA256>

where the HMAC covers   "<t>.<METHOD>.<path>?<query>.<sha256 of the body>"

so a request copied off the wire can't be edited (the HMAC stops matching) or replayed later
(t must be within WINDOW seconds of now). The Java side is MlSignature.java: keep the two in step.
(/health stays open so anyone can check the server is up.)
"""
import hashlib
import hmac
import os
import time

from fastapi import Header, HTTPException, Request

WINDOW = 300            # seconds either side of now that a signed request is accepted


def sign(key: str, t: str, method: str, target: str, body: bytes) -> str:
    """target = path, plus "?query" when there is one."""
    message = f"{t}.{method.upper()}.{target}.{hashlib.sha256(body).hexdigest()}"
    return hmac.new(key.encode(), message.encode(), hashlib.sha256).hexdigest()


def _parts(header: str) -> dict:
    return dict(p.split("=", 1) for p in header.split(",") if "=" in p)


async def require_signature(request: Request,
                            x_dewlane_auth: str = Header("", description="t=<unix seconds>,v1=<HMAC-SHA256> (see api/security.py)")) -> None:
    key = os.getenv("ML_API_KEY")
    if not key or key == "change-me":
        raise HTTPException(503, "ML_API_KEY is not set in .env, so the AI endpoints are locked.")
    parts = _parts(x_dewlane_auth)
    t, given = parts.get("t", ""), parts.get("v1", "")
    if not t.isdigit() or abs(time.time() - int(t)) > WINDOW:
        raise HTTPException(401, "Missing or expired X-Dewlane-Auth signature.")
    target = request.url.path + (f"?{request.url.query}" if request.url.query else "")
    # compare_digest takes the same time wherever the first wrong letter is (no timing hints)
    if not hmac.compare_digest(sign(key, t, request.method, target, await request.body()), given):
        raise HTTPException(401, "The X-Dewlane-Auth signature doesn't match this request.")
