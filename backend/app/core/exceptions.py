from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from loguru import logger
from slowapi.errors import RateLimitExceeded


class AppError(Exception):
    """Domain error rendered in the standard API error envelope."""

    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class SecurityError(AppError):
    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(code=code, message=message, status_code=status_code)


def _request_id(request: Request) -> str:
    return getattr(request.state, "request_id", "req_unknown")


def error_payload(code: str, message: str, request_id: str) -> dict[str, Any]:
    return {
        "error": {
            "code": code,
            "message": message,
            "request_id": request_id,
        }
    }


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
        logger.bind(request_id=_request_id(request)).warning(
            "AppError {code}: {message}", code=exc.code, message=exc.message
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=error_payload(exc.code, exc.message, _request_id(request)),
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else {"msg": "Noto'g'ri so'rov"}
        field = ".".join(str(part) for part in first.get("loc", [])
                         if part not in {"body", "query", "path"})
        message = f"{field}: {first.get('msg', 'validatsiya xatosi')}" if field else str(
            first.get("msg", "validatsiya xatosi")
        )
        return JSONResponse(
            status_code=422,
            content=error_payload("VALIDATION_ERROR", message, _request_id(request)),
        )

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
        return JSONResponse(
            status_code=429,
            content=error_payload(
                "RATE_LIMITED",
                "So'rovlar soni chegaradan oshdi. Biroz kutib turing.",
                _request_id(request),
            ),
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.bind(request_id=_request_id(request)).exception(
            "Kutilmagan xato: {exc}", exc=exc
        )
        return JSONResponse(
            status_code=500,
            content=error_payload(
                "INTERNAL_SERVER_ERROR",
                "Serverda kutilmagan xato yuz berdi.",
                _request_id(request),
            ),
        )
