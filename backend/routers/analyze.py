"""Análisis público CV vs. oferta (no requiere cuenta)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, UploadFile

from ..config import Settings, get_settings
from ..errors import ApiError
from ..schemas import AnalysisResult
from ..services.matcher import match_resume
from ..services.pdf_parser import clean_text, extract_text_from_pdf

router = APIRouter(tags=["analyze"])

MIN_RESUME_CHARS = 50
MIN_JOB_CHARS = 30


@router.post(
    "/analyze",
    response_model=AnalysisResult,
    summary="Compara un CV (PDF o texto) con una oferta laboral",
)
def analyze(
    job_description: str = Form(..., max_length=20000, description="Texto de la oferta"),
    resume_text: str | None = Form(None, max_length=30000, description="CV en texto plano"),
    file: UploadFile | None = File(None, description="CV en PDF (máx. 5 MB)"),
    settings: Settings = Depends(get_settings),
) -> dict:
    if len(job_description.strip()) < MIN_JOB_CHARS:
        raise ApiError(400, "job_description_too_short", "La oferta es demasiado corta")

    if file is not None and file.filename:
        text = extract_text_from_pdf(file.file.read(settings.max_pdf_bytes + 1), settings.max_pdf_bytes)
    elif resume_text and len(resume_text.strip()) >= MIN_RESUME_CHARS:
        text = clean_text(resume_text)
    else:
        raise ApiError(400, "resume_required", "Subí un PDF o pegá el texto de tu CV")

    return match_resume(text, job_description)
