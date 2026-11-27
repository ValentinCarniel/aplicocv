from datetime import date

from backend.services.matcher import (
    detect_job_level,
    estimate_cv_years,
    extract_job_skills,
    extract_required_years,
    extract_skills,
    match_resume,
)

CV = """Sofía Martínez - Desarrolladora Full Stack
sofia@example.com | linkedin.com/in/sofia | github.com/sofia

Experiencia laboral
Desarrolladora Full Stack - Acme (03/2022 - Actualidad)
- Desarrollé APIs RESTful con Python y FastAPI sobre PostgreSQL.
- Reduje 40% el tiempo de carga del frontend en React con Vite.
- Configuré pipelines de CI/CD con GitHub Actions y Docker.

Educación
Tecnicatura en Desarrollo de Software (2018 - 2021)

Habilidades: JS, TypeScript, Git, Scrum, trabajo en equipo, inglés intermedio.
"""

JOB = """Buscamos Full Stack Developer Semi Senior

Requisitos:
- 2+ años de experiencia en desarrollo web
- Python (Django o FastAPI)
- React y JavaScript
- PostgreSQL
- Docker

Deseable:
- AWS
- Kubernetes

Beneficios:
- Cursos de Excel
"""

TODAY = date(2026, 11, 26)


def test_alias_and_word_boundaries():
    hits = extract_skills("Trabajé con JS, Node.js, Java y C++ en Linux. Postgres y React Native.")
    assert {"JavaScript", "Node.js", "Java", "C++", "Linux", "PostgreSQL", "React Native"} <= set(hits)
    assert "React" not in hits  # "React Native" no debe contar como React
    assert "C" not in hits


def test_java_is_not_javascript():
    hits = extract_skills("Experiencia en JavaScript y TypeScript")
    assert "Java" not in hits
    assert {"JavaScript", "TypeScript"} <= set(hits)


def test_ambiguous_words_need_case():
    hits = extract_skills("We need a solid go-to-market plan and express interest")
    assert not {"SOLID", "Go", "Express"} & set(hits)
    hits = extract_skills("Backend en Go, Express y principios SOLID")
    assert {"Go", "Express", "SOLID"} <= set(hits)


def test_job_sections_required_vs_nice():
    skills = {s.skill: s for s in extract_job_skills(JOB)}
    assert skills["Python"].required and skills["Docker"].required
    assert not skills["AWS"].required and not skills["Kubernetes"].required
    assert "Excel" not in skills  # aparece solo en beneficios


def test_inline_nice_marker():
    skills = {s.skill: s for s in extract_job_skills("Requisitos: Python, Django.\nConocer Redis es un plus.")}
    assert skills["Python"].required
    assert not skills["Redis"].required


def test_years_and_levels():
    assert extract_required_years(JOB) == 2
    assert extract_required_years("Mínimo 3 years of experience with Python") == 3
    assert detect_job_level(JOB) == "semi_senior"
    assert detect_job_level("Senior Backend Engineer") == "senior"
    # 2022 -> 2026 en experiencia; la educación (2018-2021) no cuenta
    assert estimate_cv_years(CV, TODAY) == 4.0


def test_match_resume_scoring():
    result = match_resume(CV, JOB, today=TODAY)
    matched = {m["skill"] for m in result["matched"]}
    missing = {m["skill"] for m in result["missing"]}
    assert {"Python", "FastAPI", "React", "JavaScript", "PostgreSQL", "Docker"} <= matched
    assert {"AWS", "Kubernetes"} <= missing
    assert "Django" not in missing  # "Django o FastAPI": alcanza con FastAPI
    assert 50 <= result["score"] <= 95
    assert result["level"] in {"good", "excellent", "fair"}
    codes = {s["code"] for s in result["suggestions"]}
    assert "missing_nice" in codes
    assert "term_mismatch" in codes  # el CV dice "JS" y la oferta "JavaScript"
    assert "add_email" not in codes and "add_github" not in codes


def test_alternatives_count_once_when_missing():
    result = match_resume("Sé Python y SQL. Contacto: a@b.com", "Requisitos: Python. Experiencia con AWS o GCP.")
    missing = result["missing"]
    assert len(missing) == 1
    assert missing[0]["skill"] in {"AWS", "Google Cloud"}
    assert len(missing[0]["alternatives"]) == 1


def test_no_skills_in_job():
    result = match_resume(CV, "Buscamos una persona con muchas ganas de aprender y crecer con nosotros.")
    assert result["score"] is None
    assert result["suggestions"][0]["code"] == "no_job_skills"
