"""Gestión del espacio de trabajo: inicializar, restablecer ejemplos o empezar de cero."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..auth import CurrentUser, get_current_user
from ..db import get_db
from ..models import Analysis, Application, Resume
from ..schemas import DemoResetOut
from ..services.demo_data import seed_demo_data

router = APIRouter(prefix="/workspace", tags=["workspace"])


@router.post("/init", response_model=DemoResetOut, summary="Inicializa el espacio del visitante")
def init_workspace(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    count = db.scalar(
        select(func.count()).select_from(Application).where(Application.user_id == user.id)
    )
    return {"reset": False, "applications": count or 0}


@router.post("/reset", response_model=DemoResetOut, summary="Carga nuevamente los datos de ejemplo")
def reset_workspace(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return {"reset": True, "applications": seed_demo_data(db, user.id)}


@router.post("/clear", response_model=DemoResetOut, summary="Vacía el espacio para empezar de cero")
def clear_workspace(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    for model in (Analysis, Application, Resume):
        db.execute(delete(model).where(model.user_id == user.id))
    db.commit()
    return {"reset": True, "applications": 0}
