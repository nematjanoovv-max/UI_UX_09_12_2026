from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from loguru import logger

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import init_db
from app.core.exceptions import register_exception_handlers
from app.core.logging import RequestContextMiddleware, configure_logging
from app.core.rate_limit import limiter
from app.services.seed_service import seed_if_empty

_init_lock = asyncio.Lock()
_is_ready = False


def _resolve_static_dir() -> Path | None:
    """SPA build'ini topadi: Docker (`backend/static`) yoki lokal (`frontend/dist`)."""
    candidates = [
        Path(__file__).resolve().parents[1] / "static",
        Path(__file__).resolve().parents[2] / "frontend" / "dist",
    ]
    for candidate in candidates:
        if (candidate / "index.html").is_file():
            return candidate
    return None


async def _ensure_ready() -> None:
    """Jadvallarni yaratadi va (sozlangan bo'lsa) demo datasetni yuklaydi.

    Lifespan ham, birinchi HTTP so'rov ham chaqirishi mumkin — serverless
    muhitlarda startup event ishlamasligi mumkin.
    """
    global _is_ready
    if _is_ready:
        return
    async with _init_lock:
        if _is_ready:
            return
        await init_db()
        if settings.seed_demo_data and await seed_if_empty():
            logger.info("Demo dataset avtomatik yuklandi.")
        _is_ready = True


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    configure_logging("INFO" if settings.is_production else "DEBUG")
    await _ensure_ready()
    logger.info("{name} v{version} ishga tushdi ({env})",
                name=settings.app_name, version=settings.app_version,
                env=settings.environment)
    yield
    logger.info("Server to'xtatilmoqda.")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Mahsulot narxlari tarixini kuzatadi, valyutani normallashtiradi va "
        "chegirma haqiqiyligini matematik/statistik mezonlar asosida baholaydi."
    ),
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_middleware(RequestContextMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Process-Time"],
)

register_exception_handlers(app)
app.include_router(api_router, prefix=settings.api_v1_prefix)


@app.middleware("http")
async def bootstrap_guard(request, call_next):
    await _ensure_ready()
    return await call_next(request)


static_dir = _resolve_static_dir()

if static_dir is not None:
    assets_dir = static_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/favicon.svg", include_in_schema=False)
    async def favicon() -> FileResponse:
        return FileResponse(static_dir / "favicon.svg")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str) -> Response:
        if full_path.startswith("api/") or full_path in {"docs", "redoc", "openapi.json"}:
            raise HTTPException(status_code=404)
        base = static_dir.resolve()
        candidate = (static_dir / full_path).resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(base):
            return FileResponse(candidate)
        return FileResponse(static_dir / "index.html")
else:

    @app.get("/", include_in_schema=False)
    async def root() -> JSONResponse:
        return JSONResponse(
            {
                "name": settings.app_name,
                "version": settings.app_version,
                "docs": "/docs",
                "health": f"{settings.api_v1_prefix}/health",
            }
        )
