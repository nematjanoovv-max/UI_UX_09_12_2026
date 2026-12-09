"""Vercel serverless entrypoint: bitta loyihada UI (CDN) + FastAPI API.

`vercel.json` barcha `/api/*` so'rovlarini shu funksiyaga yo'naltiradi.
Funksiya bundle'iga `backend/`, `data/` va `ml/` papkalari qo'shiladi
(`includeFiles`), shuning uchun loyiha ildizidagi tuzilma saqlanadi.
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.main import app  # noqa: E402,F401
