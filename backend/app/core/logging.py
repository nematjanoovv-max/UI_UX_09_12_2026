from __future__ import annotations

import sys
import time
import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from loguru import logger
from starlette.middleware.base import BaseHTTPMiddleware

REQUEST_ID_HEADER = "X-Request-ID"
PROCESS_TIME_HEADER = "X-Process-Time"


def configure_logging(level: str = "INFO") -> None:
    logger.remove()
    logger.add(
        sys.stderr,
        level=level,
        format=(
            "<green>{time:YYYY-MM-DD HH:mm:ss.SSS}</green> | "
            "<level>{level: <8}</level> | "
            "<cyan>{extra[request_id]}</cyan> | <level>{message}</level>"
        ),
        filter=lambda record: record["extra"].setdefault("request_id", "req_system") or True,
        backtrace=False,
        diagnose=False,
    )


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Adds X-Request-ID / X-Process-Time headers and structured request logs."""

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        request_id = request.headers.get(REQUEST_ID_HEADER) or f"req_{uuid.uuid4().hex[:8]}"
        request.state.request_id = request_id
        started = time.perf_counter()

        with logger.contextualize(request_id=request_id):
            try:
                response = await call_next(request)
            except Exception:
                logger.exception("So'rov bajarilmadi: {method} {path}",
                                 method=request.method, path=request.url.path)
                raise
            elapsed_ms = (time.perf_counter() - started) * 1000
            response.headers[REQUEST_ID_HEADER] = request_id
            response.headers[PROCESS_TIME_HEADER] = f"{elapsed_ms:.1f}ms"
            log = logger.info if response.status_code < 500 else logger.warning
            log(
                "{method} {path} -> {status} ({elapsed:.1f}ms)",
                method=request.method,
                path=request.url.path,
                status=response.status_code,
                elapsed=elapsed_ms,
            )
            return response
