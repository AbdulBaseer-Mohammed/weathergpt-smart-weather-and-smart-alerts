import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import HTTPException, Request, status

_REQUEST_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)


def rate_limit(bucket_name: str, max_requests: int = 30, window_seconds: int = 60):
    """Lightweight sliding-window rate limiter dependency for sensitive APIs."""

    def _dependency(request: Request) -> None:
        client_host = request.client.host if request.client else "unknown"
        key = f"{bucket_name}:{client_host}"
        now = time.monotonic()
        dq = _REQUEST_BUCKETS[key]
        while dq and (now - dq[0]) > window_seconds:
            dq.popleft()
        if len(dq) >= max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please slow down and try again shortly.",
            )
        dq.append(now)

    return _dependency
