"""Métricas del buscador de empleo: embudo, actividad semanal y skills más pedidas."""
from __future__ import annotations

from collections import Counter
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import CurrentUser, get_current_user
from ..db import get_db
from ..models import APPLICATION_STATUSES, Application
from ..schemas import StatsOut
from ..services.skills_db import SKILL_CATEGORY

router = APIRouter(tags=["stats"])

FUNNEL = ("applied", "hr_interview", "technical", "offer")
WEEKS = 8


@router.get("/stats", response_model=StatsOut, summary="Métricas de mis postulaciones")
def get_stats(
    db: Session = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    today = date.today()

    # Agregación en SQL: cantidad por estado
    rows = db.execute(
        select(Application.status, func.count())
        .where(Application.user_id == user.id)
        .group_by(Application.status)
    ).all()
    by_status = {status: 0 for status in APPLICATION_STATUSES}
    by_status.update({status: count for status, count in rows})
    total = sum(by_status.values())

    avg_score = db.scalar(
        select(func.avg(Application.match_score)).where(
            Application.user_id == user.id, Application.match_score.is_not(None)
        )
    )

    # Embudo: una postulación en "technical" ya pasó por "applied" y "hr_interview".
    # Las rechazadas cuentan como postuladas.
    reached = {stage: 0 for stage in FUNNEL}
    for status, count in by_status.items():
        if status == "rejected":
            reached["applied"] += count
        elif status in FUNNEL:
            for stage in FUNNEL[: FUNNEL.index(status) + 1]:
                reached[stage] += count
    funnel = [{"stage": stage, "count": reached[stage]} for stage in FUNNEL]
    response_rate = round(reached["hr_interview"] / reached["applied"], 3) if reached["applied"] else None

    # Actividad semanal (lunes a domingo) de las últimas 8 semanas
    current_monday = today - timedelta(days=today.weekday())
    first_monday = current_monday - timedelta(weeks=WEEKS - 1)
    applied_dates = db.scalars(
        select(Application.applied_at).where(
            Application.user_id == user.id, Application.applied_at >= first_monday
        )
    ).all()
    weeks = Counter((d - timedelta(days=d.weekday())) for d in applied_dates if d)
    weekly = [
        {"week_start": first_monday + timedelta(weeks=i), "count": weeks.get(first_monday + timedelta(weeks=i), 0)}
        for i in range(WEEKS)
    ]

    # Skills más pedidas en las ofertas guardadas
    skill_lists = db.scalars(select(Application.job_skills).where(Application.user_id == user.id)).all()
    counter = Counter(skill for skills in skill_lists for skill in (skills or []))
    top_skills = [
        {"skill": skill, "category": SKILL_CATEGORY.get(skill, "tools"), "count": count}
        for skill, count in counter.most_common(10)
    ]

    return {
        "total": total,
        "active": total - by_status["rejected"] - by_status["offer"],
        "by_status": by_status,
        "funnel": funnel,
        "response_rate": response_rate,
        "avg_match_score": round(avg_score) if avg_score is not None else None,
        "weekly": weekly,
        "top_skills": top_skills,
    }
