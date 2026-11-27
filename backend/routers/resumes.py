"""CVs guardados del usuario."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import CurrentUser, get_current_user
from ..config import Settings, get_settings
from ..db import get_db
from ..errors import ApiError
from ..models import Resume
from ..schemas import ResumeOut
from ..services.matcher import analyze_resume_profile
from ..services.pdf_parser import clean_text, extract_text_from_pdf

router = APIRouter(prefix="/resumes", tags=["resumes"])


def get_owned_resume(db: Session, user: CurrentUser, resume_id: uuid.UUID) -> Resume:
    resume = db.get(Resume, resume_id)
    if resume is None or resume.user_id != user.id:
        raise ApiError(404, "resume_not_found", "CV no encontrado")
    return resume


@router.get("", response_model=list[ResumeOut], summary="Lista mis CVs")
def list_resumes(db: Session = Depends(get_db), user: CurrentUser = Depends(get_current_user)):
    stmt = select(Resume).where(Resume.user_id == user.id).order_by(Resume.created_at.desc())
    return db.scalars(stmt).all()


@router.post("", response_model=ResumeOut, status_code=201, summary="Sube un CV (PDF o texto)")
def create_resume(
    file: UploadFile | None = File(None),
    text: str | None = Form(None, max_length=30000),
    title: str | None = Form(None, max_length=120),
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
):
    count = db.scalar(select(func.count()).select_from(Resume).where(Resume.user_id == user.id)) or 0
    if count >= settings.max_resumes_per_user:
        raise ApiError(400, "resume_limit", "Alcanzaste el máximo de CVs guardados")

    file_name = None
    if file is not None and file.filename:
        content = extract_text_from_pdf(file.file.read(settings.max_pdf_bytes + 1), settings.max_pdf_bytes)
        file_name = file.filename[:255]
    elif text and len(text.strip()) >= 50:
        content = clean_text(text)
    else:
        raise ApiError(400, "resume_required", "Subí un PDF o pegá el texto de tu CV")

    profile = analyze_resume_profile(content)
    resume = Resume(
        user_id=user.id,
        title=(title or (file_name or "CV").rsplit(".", 1)[0])[:120],
        file_name=file_name,
        extracted_text=content,
        skills=profile["skills"],
        years_experience=profile["years_experience"],
    )
    db.add(resume)
    db.commit()
    return resume


@router.delete("/{resume_id}", status_code=204, summary="Elimina un CV")
def delete_resume(
    resume_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    db.delete(get_owned_resume(db, user, resume_id))
    db.commit()
    return Response(status_code=204)
