"""Conexión a PostgreSQL (Supabase) con SQLAlchemy 2.0.

En serverless (Vercel) se usa NullPool y el *transaction pooler* de Supabase (puerto 6543).
En desarrollo local, si DATABASE_URL no está configurada, usa un archivo SQLite local
para que la app funcione al instante con todos los datos.
"""
from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from .config import get_settings
from .errors import ApiError


class Base(DeclarativeBase):
    pass


_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None
_LOCAL_SQLITE = Path(__file__).resolve().parent.parent / ".local_dev.db"


def normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def get_engine() -> Engine:
    global _engine, _session_factory
    if _engine is None:
        settings = get_settings()
        url = settings.database_url
        if not url:
            if settings.is_vercel:
                raise ApiError(503, "db_not_configured", "DATABASE_URL no está configurada")
            url = f"sqlite:///{_LOCAL_SQLITE.as_posix()}"
        else:
            url = normalize_database_url(url)

        if url.startswith("postgresql"):
            _engine = create_engine(
                url, poolclass=NullPool, connect_args={"prepare_threshold": None}
            )
        else:
            _engine = create_engine(url, connect_args={"check_same_thread": False})
            from . import models as _models  # noqa: F401
            Base.metadata.create_all(_engine)

        _session_factory = sessionmaker(bind=_engine, expire_on_commit=False)
    return _engine


def get_db() -> Iterator[Session]:
    get_engine()
    assert _session_factory is not None
    db = _session_factory()
    try:
        yield db
    finally:
        db.close()
