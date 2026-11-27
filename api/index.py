"""Punto de entrada para Vercel Serverless Functions (runtime Python).

Vercel enruta /api/* a este archivo (ver vercel.json) y ejecuta la app ASGI de FastAPI.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.main import app  # noqa: E402

__all__ = ["app"]
