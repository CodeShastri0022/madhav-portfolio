"""Retry timing and per-destination rate limiting."""

from __future__ import annotations

import random


def next_delay(attempt: int, *, base_s: float = 5.0, cap_s: float = 3600.0, rng: random.Random | None = None) -> float:
    """Exponential backoff with full jitter (AWS Architecture Blog, 2015).

    ``attempt`` counts failed tries so far, starting at 1. The delay is drawn
    uniformly from [0, min(cap, base * 2**(attempt-1))], which spreads retries
    from many messages instead of having them hit a recovering server together.
    """
    if attempt < 1:
        raise ValueError("attempt starts at 1")
    ceiling = min(cap_s, base_s * 2 ** (attempt - 1))
    return (rng or random).uniform(0, ceiling)


class TokenBucket:
    """Classic token bucket: ``rate`` tokens per second, at most ``burst``."""

    def __init__(self, rate: float, burst: int) -> None:
        if rate <= 0 or burst < 1:
            raise ValueError("rate must be > 0 and burst >= 1")
        self.rate = rate
        self.burst = burst
        self._tokens = float(burst)
        self._last: float | None = None

    def try_take(self, now: float) -> bool:
        if self._last is not None:
            self._tokens = min(self.burst, self._tokens + (now - self._last) * self.rate)
        self._last = now
        if self._tokens >= 1:
            self._tokens -= 1
            return True
        return False
