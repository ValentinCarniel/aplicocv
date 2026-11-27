"""Identificación automática de espacio de trabajo por visitante (sin login).

Cada navegador genera un UUID y lo envía en el header `X-Workspace-Id`.
La primera vez que un visitante entra, se crea su espacio en PostgreSQL y se
cargan automáticamente datos de ejemplo realistas para que pueda probar todo en 1 clic.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass

from fastapi import Depends, Header
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import get_db
from .errors import ApiError
from .models import Workspace
from .services.demo_data import seed_demo_data


@dataclass(frozen=True)
class CurrentUser:
    id: uuid.UUID


def ensure_workspace(db: Session, workspace_id: uuid.UUID) -> bool:
    """Crea el workspace y carga ejemplos si es la primera visita. Devuelve True si se creó."""
    if db.get(Workspace, workspace_id) is not None:
        return False
    try:
        with db.begin_nested():
            db.add(Workspace(id=workspace_id))
            db.flush()
    except IntegrityError:
        return False
    seed_demo_data(db, workspace_id)
    return True


def get_current_user(
    x_workspace_id: str | None = Header(default=None, alias="X-Workspace-Id"),
    db: Session = Depends(get_db),
) -> CurrentUser:
    if not x_workspace_id:
        raise ApiError(400, "invalid_workspace", "Falta el identificador de espacio")
    try:
        workspace_id = uuid.UUID(x_workspace_id)
    except ValueError as exc:
        raise ApiError(400, "invalid_workspace", "Identificador de espacio inválido") from exc

    ensure_workspace(db, workspace_id)
    return CurrentUser(id=workspace_id)
