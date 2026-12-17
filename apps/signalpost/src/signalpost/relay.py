"""The delivery worker: takes due messages, signs them and POSTs them."""

from __future__ import annotations

import random
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass, field
from urllib.parse import urlsplit

from .backoff import TokenBucket, next_delay
from .signing import sign
from .store import Message, Store
from .urlguard import Resolver, UnsafeDestinationError, check_destination, system_resolver

# (url, body, headers, timeout) -> HTTP status. Raises OSError on network failure.
Transport = Callable[[str, bytes, dict[str, str], float], int]


def urllib_transport(url: str, body: bytes, headers: dict[str, str], timeout: float) -> int:
    if not url.startswith(("https://", "http://")):
        raise ValueError("only http(s) destinations are sent")
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")  # noqa: S310 (scheme checked)
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        with opener.open(req, timeout=timeout) as resp:
            return resp.status
    except urllib.error.HTTPError as exc:
        return exc.code


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    # A redirect could send the signed request to an address the URL check
    # never saw, so redirects count as failures instead of being followed.
    def redirect_request(self, *args, **kwargs):  # noqa: ANN002, ANN003
        return None


@dataclass
class RelayConfig:
    secret: bytes
    max_attempts: int = 8
    timeout_s: float = 10.0
    rate_per_s: float = 5.0
    burst: int = 10
    allow_http: bool = False
    allow_private: bool = False


@dataclass
class Relay:
    store: Store
    config: RelayConfig
    transport: Transport = urllib_transport
    resolver: Resolver = system_resolver
    clock: Callable[[], float] = time.time
    rng: random.Random = field(default_factory=random.Random)
    _buckets: dict[str, TokenBucket] = field(default_factory=dict)

    def _bucket(self, host: str) -> TokenBucket:
        if host not in self._buckets:
            self._buckets[host] = TokenBucket(self.config.rate_per_s, self.config.burst)
        return self._buckets[host]

    def run_once(self) -> dict[str, int]:
        """Process every due message once. Returns counts by outcome."""
        counts = {"delivered": 0, "retry": 0, "dead": 0, "throttled": 0}
        now = self.clock()
        for msg in self.store.due(now):
            counts[self._deliver(msg, now)] += 1
        return counts

    def _deliver(self, msg: Message, now: float) -> str:
        host = urlsplit(msg.destination).hostname or ""
        if not self._bucket(host).try_take(now):
            return "throttled"  # stays pending; picked up on a later pass
        try:
            check_destination(
                msg.destination,
                resolver=self.resolver,
                allow_http=self.config.allow_http,
                allow_private=self.config.allow_private,
            )
        except UnsafeDestinationError as exc:
            self.store.mark_failed(msg.id, now, f"unsafe destination: {exc}", None)
            return "dead"
        headers = sign(self.config.secret, msg.id, int(now), msg.body)
        headers["content-type"] = "application/json"
        headers["user-agent"] = "signalpost/0.1"
        try:
            status = self.transport(msg.destination, msg.body, headers, self.config.timeout_s)
            error = None if 200 <= status < 300 else f"HTTP {status}"
        except OSError as exc:
            status, error = 0, f"network: {exc.__class__.__name__}"
        if error is None:
            self.store.mark_delivered(msg.id, now, status)
            return "delivered"
        attempt = msg.attempts + 1
        permanent = status in (400, 401, 403, 404, 410, 413, 422)
        if permanent or attempt >= self.config.max_attempts:
            self.store.mark_failed(msg.id, now, error, None)
            return "dead"
        self.store.mark_failed(msg.id, now, error, now + next_delay(attempt, rng=self.rng))
        return "retry"
