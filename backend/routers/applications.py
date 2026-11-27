"""CRUD de postulaciones + movimiento en el Kanban + análisis contra un CV guardado."""
from __future__ import annotations

import uuid
from datetime import date

from fastapi import APIRouter, Depends, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import CurrentUser, get_current_user
from ..db import get_db
from ..errors import ApiError
from ..models import Analysis, Application
from ..schemas import (
    AnalysisResult,
    AnalyzeApplicationRequest,
    ApplicationCreate,
    ApplicationMove,
    ApplicationOut,
    ApplicationUpdate,
)
from ..services.matcher import extract_job_skills, match_resume
from .resumes import get_owned_resume

router = APIRouter(prefix="/applications", tags=["applications"])


def _job_skill_names(job_description: str) -> list[str]:
    return [s.skill for s in extract_job_skills(job_description)] if job_description.strip() else []


def _get_owned(db: Session, user: CurrentUser, application_id: uuid.UUID) -> Application:
    application = db.get(Application, application_id)
    if application is None or application.user_id != user.id:
        raise ApiError(404, "application_not_found", "Postulación no encontrada")
    return application


def _column(db: Session, user: CurrentUser, status: str, exclude: uuid.UUID | None = None):
    stmt = select(Application).where(Application.user_id == user.id, Application.status == status)
    if exclude is not None:
        stmt = stmt.where(Application.id != exclude)
    return list(db.scalars(stmt.order_by(Application.position_index, Application.created_at)))


def _list(db: Session, user: CurrentUser) -> list[Application]:
    stmt = (
        select(Application)
        .where(Application.user_id == user.id)
        .order_by(Application.status, Application.position_index, Application.created_at)
    )
    return list(db.scalars(stmt))


@router.get("", response_model=list[ApplicationOut], summary="Lista mis postulaciones")
def list_applications(db: Session = Depends(get_db), user: CurrentUser = Depends(get_current_user)):
    return _list(db, user)


@router.post("", response_model=ApplicationOut, status_code=201, summary="Crea una postulación")
def create_application(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    last_index = db.scalar(
        select(func.max(Application.position_index)).where(
            Application.user_id == user.id, Application.status == payload.status
        )
    )
    data = payload.model_dump(mode="json")
    data["applied_at"] = payload.applied_at or (date.today() if payload.status != "saved" else None)
    application = Application(
        user_id=user.id,
        **data,
        position_index=(last_index + 1) if last_index is not None else 0,
        job_skills=_job_skill_names(payload.job_description),
    )
    db.add(application)
    db.commit()
    return application


@router.patch("/{application_id}", response_model=ApplicationOut, summary="Edita una postulación")
def update_application(
    application_id: uuid.UUID,
    payload: ApplicationUpdate,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    application = _get_owned(db, user, application_id)
    data = payload.model_dump(mode="json", exclude_unset=True)
    if "applied_at" in data:
        data["applied_at"] = payload.applied_at
    for key, value in data.items():
        setattr(application, key, value)
    if application.salary_min is not None and application.salary_max is not None \
            and application.salary_max < application.salary_min:
        raise ApiError(400, "invalid_salary_range", "El salario máximo debe ser mayor al mínimo")
    if "job_description" in data:
        application.job_skills = _job_skill_names(application.job_description)
        application.match_score = None
    db.commit()
    return application


@router.post(
    "/{application_id}/move",
    response_model=list[ApplicationOut],
    summary="Mueve una tarjeta del Kanban (columna y posición)",
)
def move_application(
    application_id: uuid.UUID,
    payload: ApplicationMove,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    application = _get_owned(db, user, application_id)
    old_status = application.status

    target = _column(db, user, payload.status, exclude=application.id)
    target.insert(min(payload.position_index, len(target)), application)
    application.status = payload.status
    if payload.status != "saved" and application.applied_at is None:
        application.applied_at = date.today()
    for index, item in enumerate(target):
        item.position_index = index

    if old_status != payload.status:
        for index, item in enumerate(_column(db, user, old_status, exclude=application.id)):
            item.position_index = index

    db.commit()
    return _list(db, user)


@router.delete("/{application_id}", status_code=204, summary="Elimina una postulación")
def delete_application(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    db.delete(_get_owned(db, user, application_id))
    db.commit()
    return Response(status_code=204)


@router.post(
    "/{application_id}/analyze",
    response_model=AnalysisResult,
    summary="Analiza la oferta de esta postulación contra uno de mis CVs",
)
def analyze_application(
    application_id: uuid.UUID,
    payload: AnalyzeApplicationRequest,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    application = _get_owned(db, user, application_id)
    resume = get_owned_resume(db, user, payload.resume_id)
    if len(application.job_description.strip()) < 30:
        raise ApiError(400, "job_description_too_short", "La postulación no tiene una descripción suficiente")

    result = match_resume(resume.extracted_text, application.job_description)
    application.match_score = result["score"]
    db.add(Analysis(
        user_id=user.id, resume_id=resume.id, application_id=application.id,
        score=result["score"], result=result,
    ))
    db.commit()
    return result


@router.get(
    "/{application_id}/analysis",
    response_model=AnalysisResult | None,
    summary="Último análisis de esta postulación",
)
def latest_analysis(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    application = _get_owned(db, user, application_id)
    analysis = db.scalars(
        select(Analysis)
        .where(Analysis.application_id == application.id)
        .order_by(Analysis.created_at.desc())
        .limit(1)
    ).first()
    return analysis.result if analysis else None
