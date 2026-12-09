from __future__ import annotations

import os
from collections.abc import AsyncGenerator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings


class Base(DeclarativeBase):
    pass


def normalize_database_url(url: str) -> str:
    """Render/Neon hand out `postgres://` URLs — SQLAlchemy needs the +asyncpg dialect."""
    if url.startswith("postgres://"):
        return "postgresql+asyncpg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+asyncpg://" + url[len("postgresql://"):]
    return url


def _asyncpg_url_and_args(url: str) -> tuple[str, dict, bool]:
    """asyncpg `sslmode`/`channel_binding` query argsini qabul qilmaydi.

    Neon pooled URL'larida bu parametrlar uchraydi — ularni olib tashlab,
    TLS va (pooler uchun) statement-cache'ni connect_args orqali beramiz.
    """
    parts = urlsplit(url)
    pairs = parse_qsl(parts.query)
    sslmode = dict(pairs).get("sslmode", "require")
    cleaned = urlunsplit(
        (
            parts.scheme,
            parts.netloc,
            parts.path,
            urlencode([(k, v) for k, v in pairs if k not in {"sslmode", "channel_binding"}]),
            parts.fragment,
        )
    )
    connect_args = {"ssl": sslmode not in {"disable", "allow"}}
    pooled = "-pooler" in (parts.hostname or "")
    return cleaned, connect_args, pooled


def _effective_database_url(url: str | None) -> str:
    raw = url or settings.database_url
    if url is None and "-pooler" in raw:
        unpooled = os.getenv("DATABASE_URL_UNPOOLED")
        if unpooled:
            return unpooled
    return raw


def build_engine(url: str | None = None) -> AsyncEngine:
    database_url = normalize_database_url(_effective_database_url(url))
    kwargs: dict = {"echo": False, "pool_pre_ping": True}
    if database_url.startswith("sqlite"):
        kwargs.pop("pool_pre_ping")
        return create_async_engine(database_url, **kwargs)
    pooled = False
    if database_url.startswith("postgresql+asyncpg"):
        database_url, connect_args, pooled = _asyncpg_url_and_args(database_url)
        if pooled:
            connect_args["statement_cache_size"] = 0
        kwargs["connect_args"] = connect_args

    engine = create_async_engine(database_url, **kwargs)
    if "postgresql+asyncpg" in database_url and pooled:
        engine.dialect.prepared_statement_cache_size = 0
    return engine


engine: AsyncEngine = build_engine()
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session


async def init_db(target_engine: AsyncEngine | None = None) -> None:
    """Create tables when running without Alembic (local dev / demo boots)."""
    from app import models  # noqa: F401  (register mappers)

    active_engine = target_engine or engine
    async with active_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
