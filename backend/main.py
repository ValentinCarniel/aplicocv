"""Aplicación FastAPI de AplicoCV."""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .errors import register_error_handlers
from .routers import analyze, applications, demo, resumes, stats

API_VERSION = "1.0.0"

DESCRIPTION = """
**AplicoCV** compara tu CV con una oferta laboral como lo haría un ATS
(Applicant Tracking System) y organiza tu búsqueda de empleo en un tablero Kanban.
"""


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="AplicoCV API",
        version=API_VERSION,
        description=DESCRIPTION,
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)

    for module in (analyze, resumes, applications, stats, demo):
        app.include_router(module.router, prefix="/api")

    @app.get("/api/health", tags=["health"], summary="Estado del servicio")
    def health() -> dict:
        return {"status": "ok", "version": API_VERSION, "database": bool(settings.database_url)}

    return app


app = create_app()
