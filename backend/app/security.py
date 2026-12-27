"""Local access control (token + rate limiting) to protect quota on local/LAN setups."""

from __future__ import annotations

import hmac
import time
from collections import OrderedDict, deque
from collections.abc import Mapping
from threading import Lock
from typing import Any

from fastapi import HTTPException, Request, status

from app.config import Settings

DEFAULT_MAX_TRACKED_KEYS = 10_000
DEFAULT_AUTH_FAILURE_LIMIT_PER_MINUTE = 10
DEFAULT_HEALTH_LIMIT_PER_MINUTE = 60


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window rate limiter with LRU eviction."""

    def __init__(
        self,
        max_requests_per_minute: int,
        max_tracked_keys: int = DEFAULT_MAX_TRACKED_KEYS,
        window_seconds: float = 60.0,
    ) -> None:
        self._limit = max_requests_per_minute
        self._max_tracked_keys = max(1, max_tracked_keys)
        self._window_seconds = window_seconds
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()
        self._lock = Lock()

    @property
    def tracked_key_count(self) -> int:
        """Return the number of currently tracked client keys."""
        with self._lock:
            return len(self._hits)

    def check(self, client_key: str) -> None:
        """Record a request for client_key or raise HTTP 429 if limit exceeded."""
        now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            # Opportunistically prune the oldest entry if all its hits have expired.
            if self._hits:
                oldest_key, oldest_bucket = next(iter(self._hits.items()))
                if oldest_key != client_key and (not oldest_bucket or oldest_bucket[-1] < cutoff):
                    del self._hits[oldest_key]

            bucket = self._hits.get(client_key)
            if bucket is not None:
                while bucket and bucket[0] < cutoff:
                    bucket.popleft()
                self._hits.move_to_end(client_key)
                if len(bucket) >= self._limit:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="Rate limit exceeded. Please wait before sending another request.",
                    )
                bucket.append(now)
                return

            while len(self._hits) >= self._max_tracked_keys:
                self._hits.popitem(last=False)

            new_bucket: deque[float] = deque()
            if self._limit <= 0:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please wait before sending another request.",
                )
            new_bucket.append(now)
            self._hits[client_key] = new_bucket


def constant_time_token_equals(provided: str | bytes, expected: str) -> bool:
    """Compare a provided token against expected using UTF-8 constant-time digest."""
    provided_bytes = provided.encode("utf-8") if isinstance(provided, str) else provided
    expected_bytes = expected.encode("utf-8")
    return hmac.compare_digest(provided_bytes, expected_bytes)


def get_client_host(request: Request) -> str:
    """Return the direct peer IP; intentionally ignores spoofable X-Forwarded-For."""
    return request.client.host if request.client and request.client.host else "unknown"


def get_scope_client_host(scope: Mapping[str, Any]) -> str:
    """Return the direct peer IP from an ASGI scope; ignores X-Forwarded-For."""
    client = scope.get("client")
    if isinstance(client, (tuple, list)) and client and isinstance(client[0], str) and client[0]:
        return client[0]
    return "unknown"


def verify_local_app_access(
    request: Request,
    settings: Settings,
    limiter: SlidingWindowRateLimiter,
    auth_failure_limiter: SlidingWindowRateLimiter | None = None,
) -> None:
    """Enforce optional LOCAL_APP_TOKEN and per-IP rate limiting on inference endpoints."""
    client_host = get_client_host(request)
    if settings.LOCAL_APP_TOKEN:
        provided = request.headers.get("X-App-Token", "")
        if not constant_time_token_equals(provided, settings.LOCAL_APP_TOKEN):
            if auth_failure_limiter is not None:
                auth_failure_limiter.check(client_host)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing or invalid X-App-Token header.",
            )

    limiter.check(client_host)
