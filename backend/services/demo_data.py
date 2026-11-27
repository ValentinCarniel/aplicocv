"""Datos de la cuenta demo: un CV y postulaciones realistas (empresas ficticias)."""
from __future__ import annotations

import uuid
from datetime import date, timedelta

from sqlalchemy import delete
from sqlalchemy.orm import Session

from ..models import Analysis, Application, Resume
from .matcher import analyze_resume_profile, extract_job_skills, match_resume

DEMO_RESUME = """Alex Rivera
Desarrollador de Software Full Stack Jr
alex.rivera@example.com | linkedin.com/in/alexrivera-dev | github.com/alexrivera-dev | Buenos Aires, Argentina

PERFIL
Desarrollador de Software recibido, con foco en aplicaciones web full stack con Python y React.
Me interesa construir productos útiles, con código limpio, tests y despliegue continuo.

EXPERIENCIA
Desarrollador Full Stack Jr - Estudio Pixel (03/2024 - Actualidad)
- Desarrollé APIs RESTful con Python y FastAPI sobre PostgreSQL para 3 clientes.
- Construí interfaces en React con TypeScript y Tailwind CSS, mejorando 35% el tiempo de carga.
- Automaticé despliegues con Docker y GitHub Actions (CI/CD).

Soporte IT y desarrollo interno - Comercial Norte (02/2023 - 02/2024)
- Desarrollé scripts en Python para automatizar reportes en Excel, ahorrando 10 horas semanales.
- Mantuve una base de datos MySQL y consultas SQL para el área de ventas.

PROYECTOS
AplicoCV - Analizador de CV vs. ofertas laborales y seguimiento de postulaciones.

EDUCACIÓN
Tecnicatura Superior en Desarrollo de Software (2021 - 2023)

HABILIDADES
Python, JavaScript, TypeScript, React, Vite, HTML, CSS, FastAPI, Django, Node.js, PostgreSQL,
MySQL, Git, GitHub, Docker, Linux, Pytest, Scrum, trabajo en equipo, comunicación, resolución de problemas.
Idiomas: Español nativo, Inglés intermedio (B2).
"""

_JOBS: list[dict] = [
    {
        "company": "Nimbus Labs", "role": "Full Stack Developer Jr", "status": "technical",
        "days_ago": 12, "location": "Remoto (LATAM)", "salary": (900, 1300, "USD"),
        "notes": "Entrevista técnica el jueves: repasar hooks de React y SQL joins.",
        "description": """Buscamos Full Stack Developer Junior para nuestro equipo de producto.
Requisitos:
- 1+ años de experiencia en desarrollo web
- Python (FastAPI o Django)
- React y TypeScript
- PostgreSQL
- Git
Deseable:
- Docker
- AWS""",
    },
    {
        "company": "Andes Fintech", "role": "Backend Developer Python", "status": "hr_interview",
        "days_ago": 9, "location": "Híbrido - CABA", "salary": (1100, 1500, "USD"),
        "notes": "Me contactó la recruiter por LinkedIn.",
        "description": """Backend Developer Python (Semi Senior)
Requisitos:
- 2 años de experiencia con Python
- Django o FastAPI, APIs REST
- PostgreSQL y Redis
- Docker, CI/CD
- Unit testing con Pytest
Es un plus: Kafka, Kubernetes, inglés avanzado.""",
    },
    {
        "company": "Pampa Software", "role": "Frontend Developer React", "status": "applied",
        "days_ago": 5, "location": "Remoto", "salary": (800, 1100, "USD"),
        "notes": None,
        "description": """Sumate como Frontend Developer.
Requisitos:
- React, JavaScript y TypeScript
- HTML, CSS, Tailwind CSS
- Consumo de APIs REST
- Git y metodologías ágiles (Scrum)
Deseable:
- Next.js
- Testing con Jest o Vitest
- Figma""",
    },
    {
        "company": "Patagonia Data", "role": "Data Analyst Jr", "status": "rejected",
        "days_ago": 33, "location": "Remoto", "salary": None,
        "notes": "Pidieron más experiencia en Power BI.",
        "description": """Data Analyst Junior
Requisitos:
- SQL avanzado
- Python (Pandas, NumPy)
- Power BI o Tableau
- Estadística
Deseable: Airflow, BigQuery.""",
    },
    {
        "company": "Cóndor Cloud", "role": "DevOps Trainee", "status": "applied",
        "days_ago": 3, "location": "Córdoba", "salary": (600, 800, "USD"),
        "notes": None,
        "description": """Programa Trainee DevOps
Requisitos:
- Linux y Bash
- Docker
- Git
- Ganas de aprender AWS
Deseable: Terraform, Kubernetes, GitHub Actions.""",
    },
    {
        "company": "Río Digital", "role": "Desarrollador Full Stack", "status": "offer",
        "days_ago": 26, "location": "Rosario (híbrido)", "salary": (1000, 1400, "USD"),
        "notes": "¡Oferta recibida! Responder antes del viernes.",
        "description": """Desarrollador Full Stack
Requisitos:
- Node.js y Express
- React
- MySQL o PostgreSQL
- Git
Deseable: Docker, TypeScript, testing.""",
    },
    {
        "company": "Quebracho Health", "role": "Python Developer (FastAPI)", "status": "saved",
        "days_ago": 1, "location": "Remoto", "salary": (1200, 1600, "USD"),
        "notes": "Postular este fin de semana.",
        "description": """Python Developer
Requisitos:
- 2+ años de experiencia con Python y FastAPI
- SQLAlchemy, PostgreSQL
- Pydantic, Pytest
- Docker
Deseable: Celery, RabbitMQ, Google Cloud.""",
    },
    {
        "company": "Litoral Games", "role": "Mobile Developer Flutter", "status": "rejected",
        "days_ago": 21, "location": "Santa Fe", "salary": None,
        "notes": None,
        "description": """Mobile Developer
Requisitos:
- Flutter y Dart
- Firebase
- Publicación en Android e iOS
Deseable: Kotlin, Swift.""",
    },
    {
        "company": "Aconcagua AI", "role": "ML Engineer Jr", "status": "saved",
        "days_ago": 0, "location": "Mendoza (remoto)", "salary": None,
        "notes": None,
        "description": """ML Engineer Junior
Requisitos:
- Python, Pandas, scikit-learn
- Machine Learning y estadística
- SQL
Deseable: PyTorch, LLMs, Docker.""",
    },
    {
        "company": "Tango Commerce", "role": "Desarrollador Java Spring", "status": "applied",
        "days_ago": 16, "location": "CABA", "salary": (1000, 1300, "USD"),
        "notes": None,
        "description": """Desarrollador Java
Requisitos:
- Java 17 y Spring Boot
- Hibernate, SQL
- Microservicios, APIs REST
Deseable: Kafka, Docker.""",
    },
    {
        "company": "Puna Logistics", "role": "QA Automation Jr", "status": "hr_interview",
        "days_ago": 7, "location": "Remoto", "salary": (700, 1000, "USD"),
        "notes": "Primera entrevista con RR.HH. el lunes 10 hs.",
        "description": """QA Automation Junior
Requisitos:
- Cypress o Playwright
- JavaScript
- Postman, APIs REST
- Jira, Scrum
Deseable: CI/CD, Python.""",
    },
]


def seed_demo_data(db: Session, user_id: uuid.UUID, today: date | None = None) -> int:
    today = today or date.today()
    for model in (Analysis, Application, Resume):
        db.execute(delete(model).where(model.user_id == user_id))

    profile = analyze_resume_profile(DEMO_RESUME)
    resume = Resume(
        user_id=user_id, title="CV Alex Rivera - Full Stack", file_name="cv-alex-rivera.pdf",
        extracted_text=DEMO_RESUME, skills=profile["skills"],
        years_experience=profile["years_experience"],
    )
    db.add(resume)
    db.flush()

    column_index: dict[str, int] = {}
    for job in _JOBS:
        result = match_resume(DEMO_RESUME, job["description"], today=today)
        status = job["status"]
        salary = job["salary"] or (None, None, None)
        application = Application(
            user_id=user_id,
            company=job["company"],
            role=job["role"],
            location=job["location"],
            job_description=job["description"],
            salary_min=salary[0], salary_max=salary[1], currency=salary[2],
            status=status,
            position_index=column_index.get(status, 0),
            notes=job["notes"],
            job_skills=[s.skill for s in extract_job_skills(job["description"])],
            match_score=result["score"],
            applied_at=None if status == "saved" else today - timedelta(days=job["days_ago"]),
        )
        column_index[status] = column_index.get(status, 0) + 1
        db.add(application)
        db.flush()
        db.add(Analysis(
            user_id=user_id, resume_id=resume.id, application_id=application.id,
            score=result["score"], result=result,
        ))

    db.commit()
    return len(_JOBS)
