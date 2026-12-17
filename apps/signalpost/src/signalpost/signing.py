"""Message signing and verification.

The scheme follows the shape used by the Standard Webhooks specification:
the signed content is ``f"{msg_id}.{timestamp}.{body}"`` and the signature is
HMAC-SHA256 over it, base64-encoded and prefixed with a version tag ``v1,``.

Binding the message id and timestamp into the signature means a captured
request cannot be replayed with a new timestamp, and the receiver can reject
anything outside its tolerance window or any id it has already seen.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import time
from collections.abc import Iterable

DEFAULT_TOLERANCE_S = 300


class SignatureError(Exception):
    """Raised when a message fails verification. The message says why."""


def _sign(secret: bytes, msg_id: str, timestamp: int, body: bytes) -> str:
    content = f"{msg_id}.{timestamp}.".encode() + body
    digest = hmac.new(secret, content, hashlib.sha256).digest()
    return "v1," + base64.b64encode(digest).decode()


def sign(secret: bytes, msg_id: str, timestamp: int, body: bytes) -> dict[str, str]:
    """Return the three headers a sender attaches to a request."""
    if not secret:
        raise ValueError("secret must not be empty")
    return {
        "webhook-id": msg_id,
        "webhook-timestamp": str(timestamp),
        "webhook-signature": _sign(secret, msg_id, timestamp, body),
    }


def verify(
    secrets: Iterable[bytes],
    headers: dict[str, str],
    body: bytes,
    *,
    now: int | None = None,
    tolerance_s: int = DEFAULT_TOLERANCE_S,
) -> str:
    """Verify a request and return its message id.

    ``secrets`` may hold more than one key so that a secret can be rotated
    without dropping messages: sign with the new key, accept both for a while.
    The signature header may also carry several space-separated signatures.
    """
    lower = {k.lower(): v for k, v in headers.items()}
    try:
        msg_id = lower["webhook-id"]
        ts_raw = lower["webhook-timestamp"]
        sig_header = lower["webhook-signature"]
    except KeyError as exc:
        raise SignatureError(f"missing header {exc.args[0]}") from None
    try:
        timestamp = int(ts_raw)
    except ValueError:
        raise SignatureError("timestamp is not an integer") from None
    current = int(time.time()) if now is None else now
    if abs(current - timestamp) > tolerance_s:
        raise SignatureError("timestamp outside tolerance window")
    offered = [s for s in sig_header.split() if s.startswith("v1,")]
    if not offered:
        raise SignatureError("no v1 signature")
    for secret in secrets:
        expected = _sign(secret, msg_id, timestamp, body)
        for candidate in offered:
            if hmac.compare_digest(expected, candidate):
                return msg_id
    raise SignatureError("signature mismatch")


class ReplayGuard:
    """Remembers message ids seen within the tolerance window.

    Signature checks alone allow the same request to be delivered twice inside
    the window. Receivers that must act once use this to drop duplicates.
    Memory is bounded: ids older than the window are evicted.
    """

    def __init__(self, tolerance_s: int = DEFAULT_TOLERANCE_S) -> None:
        self._tolerance = tolerance_s
        self._seen: dict[str, int] = {}

    def check_and_remember(self, msg_id: str, now: int | None = None) -> bool:
        """Return True the first time an id is seen, False for a repeat."""
        current = int(time.time()) if now is None else now
        cutoff = current - 2 * self._tolerance
        if len(self._seen) > 1024:
            self._seen = {k: t for k, t in self._seen.items() if t >= cutoff}
        if msg_id in self._seen and self._seen[msg_id] >= cutoff:
            return False
        self._seen[msg_id] = current
        return True
