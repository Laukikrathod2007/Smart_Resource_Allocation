"""In-memory fixed-window rate limiter.

Good enough for a single process. With several workers or instances each one
counts separately, so move this to Redis before scaling out (see RISKS in SECURITY.md).
"""
import threading
import time
from collections import defaultdict

from fastapi import HTTPException, Request, status

from config import settings


class RateLimiter:
    def __init__(self, limit_per_minute: int, window_seconds: int = 60):
        self.limit = limit_per_minute
        self.window = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def hit(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            recent = [t for t in self._hits[key] if now - t < self.window]
            allowed = len(recent) < self.limit
            if allowed:
                recent.append(now)
            self._hits[key] = recent
            return allowed

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter(settings.rate_limit_per_minute)


def rate_limited(scope: str):
    def dependency(request: Request) -> None:
        client = request.client.host if request.client else "unknown"
        if not limiter.hit(f"{scope}:{client}"):
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many requests, retry in a minute")

    return dependency
