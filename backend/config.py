"""Configuración centralizada leída desde variables de entorno."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


def _csv(value: str | None) -> list[str]:
    return [item.strip() for item in (value or "").split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    database_url: str | None = None
    cors_origins: list[str] = field(default_factory=list)
    max_pdf_bytes: int = 5 * 1024 * 1024
    max_resumes_per_user: int = 10
    is_vercel: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings(
        database_url=os.getenv("DATABASE_URL") or None,
        cors_origins=_csv(os.getenv("CORS_ORIGINS", "http://localhost:5173")),
        is_vercel=bool(os.getenv("VERCEL")),
    )
