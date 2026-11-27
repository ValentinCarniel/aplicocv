"""Esquemas Pydantic (contratos de la API, visibles en /api/docs)."""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

Status = Literal["saved", "applied", "hr_interview", "technical", "offer", "rejected"]
Priority = Literal["high", "medium", "low"]


# ----------------------------------------------------------------- análisis


class MatchedSkill(BaseModel):
    skill: str
    category: str
    required: bool
    cv_term: str
    job_term: str


class MissingSkill(BaseModel):
    skill: str
    category: str
    required: bool
    alternatives: list[str] = []


class DetectedSkill(BaseModel):
    skill: str
    category: str


class CategoryScore(BaseModel):
    category: str
    matched: int
    total: int


class ExperienceInfo(BaseModel):
    required_years: int | None
    cv_years: float | None
    job_level: str | None
    cv_level: str | None


class Suggestion(BaseModel):
    code: str
    priority: Priority
    params: dict = {}


class AnalysisStats(BaseModel):
    cv_words: int
    job_skills: int
    cv_skills: int
    required_skills: int


class AnalysisResult(BaseModel):
    score: int | None = Field(description="Compatibilidad 0-100 (null si la oferta no tiene skills)")
    level: Literal["excellent", "good", "fair", "low"] | None
    skills_score: int | None
    experience_score: int | None
    matched: list[MatchedSkill]
    missing: list[MissingSkill]
    extra: list[DetectedSkill]
    categories: list[CategoryScore]
    experience: ExperienceInfo
    suggestions: list[Suggestion]
    stats: AnalysisStats


# -------------------------------------------------------------------- CVs


class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    file_name: str | None
    skills: list[str]
    years_experience: float | None
    created_at: datetime


# ---------------------------------------------------------- postulaciones


class ApplicationBase(BaseModel):
    company: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=120)
    job_url: HttpUrl | None = None
    location: str | None = Field(default=None, max_length=120)
    job_description: str = Field(default="", max_length=20000)
    salary_min: int | None = Field(default=None, ge=0)
    salary_max: int | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    notes: str | None = Field(default=None, max_length=5000)
    applied_at: date | None = None

    @model_validator(mode="after")
    def _check_salary(self):
        if self.salary_min is not None and self.salary_max is not None and self.salary_max < self.salary_min:
            raise ValueError("salary_max debe ser mayor o igual a salary_min")
        return self


class ApplicationCreate(ApplicationBase):
    status: Status = "saved"


class ApplicationUpdate(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=120)
    role: str | None = Field(default=None, min_length=1, max_length=120)
    job_url: HttpUrl | None = None
    location: str | None = Field(default=None, max_length=120)
    job_description: str | None = Field(default=None, max_length=20000)
    salary_min: int | None = Field(default=None, ge=0)
    salary_max: int | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    notes: str | None = Field(default=None, max_length=5000)
    applied_at: date | None = None


class ApplicationMove(BaseModel):
    status: Status
    position_index: int = Field(ge=0)


class ApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company: str
    role: str
    job_url: str | None
    location: str | None
    job_description: str
    salary_min: int | None
    salary_max: int | None
    currency: str | None
    status: Status
    position_index: int
    notes: str | None
    job_skills: list[str]
    match_score: int | None
    applied_at: date | None
    created_at: datetime
    updated_at: datetime


class AnalyzeApplicationRequest(BaseModel):
    resume_id: uuid.UUID


# ------------------------------------------------------------ estadísticas


class FunnelStage(BaseModel):
    stage: str
    count: int


class WeeklyPoint(BaseModel):
    week_start: date
    count: int


class SkillCount(BaseModel):
    skill: str
    category: str
    count: int


class StatsOut(BaseModel):
    total: int
    active: int
    by_status: dict[str, int]
    funnel: list[FunnelStage]
    response_rate: float | None
    avg_match_score: int | None
    weekly: list[WeeklyPoint]
    top_skills: list[SkillCount]


class DemoResetOut(BaseModel):
    reset: bool
    applications: int
