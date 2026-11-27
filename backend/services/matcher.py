"""Motor de matching CV <-> oferta laboral.

Pipeline:
1. Normaliza ambos textos (minúsculas, sin acentos) preservando posiciones.
2. Detecta skills con el diccionario (alias más largos primero, para que
   "React Native" no cuente también como "React").
3. Clasifica cada skill de la oferta como *obligatoria* o *deseable* según la
   sección o la línea donde aparece ("Requisitos", "Deseable", "es un plus"...).
4. Estima años de experiencia (explícitos o por rangos de fechas en la sección
   de experiencia) y seniority.
5. Calcula un score ponderado y genera sugerencias accionables (códigos + parámetros,
   que el frontend traduce a español o inglés).
"""
from __future__ import annotations

import bisect
import itertools
import re
from dataclasses import dataclass, field
from datetime import date
from functools import lru_cache

from .skills_db import ALIASES, CASE_SENSITIVE_PATTERNS, CATEGORIES, SKILL_CATEGORY, _norm

REQUIRED_WEIGHT = 3
NICE_WEIGHT = 1
SKILLS_SHARE = 0.8
EXPERIENCE_SHARE = 0.2

LEVELS = ("trainee", "junior", "semi_senior", "senior", "lead")


def normalize(text: str) -> str:
    """Minúsculas y sin acentos, con la MISMA longitud que el original."""
    return _norm(text)


# --------------------------------------------------------------------------- skills


@dataclass(frozen=True)
class _SkillPattern:
    skill: str
    regex: re.Pattern[str]
    case_sensitive: bool
    priority: int


@dataclass
class SkillHit:
    skill: str
    count: int = 0
    term: str = ""
    first_pos: int = -1
    positions: list[int] = field(default_factory=list)
    spans: list[tuple[int, int]] = field(default_factory=list)


def _alias_regex(alias: str) -> re.Pattern[str]:
    body = r"\s+".join(re.escape(part) for part in alias.split())
    return re.compile(rf"(?<![a-z0-9+#.]){body}(?![a-z0-9+#])")


@lru_cache(maxsize=1)
def _patterns() -> tuple[_SkillPattern, ...]:
    patterns = [
        _SkillPattern(skill, _alias_regex(alias), False, len(alias))
        for skill, aliases in ALIASES.items()
        for alias in aliases
    ]
    patterns += [
        _SkillPattern(skill, re.compile(rx), True, 0)
        for skill, regexes in CASE_SENSITIVE_PATTERNS.items()
        for rx in regexes
    ]
    patterns.sort(key=lambda p: -p.priority)
    return tuple(patterns)


def extract_skills(text: str) -> dict[str, SkillHit]:
    norm = normalize(text)
    orig_chars, norm_chars = list(text), list(norm)
    orig_s, norm_s = text, norm
    hits: dict[str, SkillHit] = {}

    for pattern in _patterns():
        source = orig_s if pattern.case_sensitive else norm_s
        matches = list(pattern.regex.finditer(source))
        if not matches:
            continue
        hit = hits.setdefault(pattern.skill, SkillHit(pattern.skill))
        for m in matches:
            hit.count += 1
            hit.positions.append(m.start())
            hit.spans.append((m.start(), m.end()))
            if hit.first_pos == -1 or m.start() < hit.first_pos:
                hit.first_pos = m.start()
                hit.term = " ".join(text[m.start():m.end()].split())
            # "Borra" el match para que alias más cortos no lo vuelvan a contar.
            for i in range(m.start(), m.end()):
                orig_chars[i] = " "
                norm_chars[i] = " "
        orig_s, norm_s = "".join(orig_chars), "".join(norm_chars)
    return hits


# ----------------------------------------------------------- requisitos de la oferta

_NICE_RX = re.compile(
    r"\b(deseables?|nice[\s-]to[\s-]haves?|plus|valorables?|se valorara|valoramos|bonus|"
    r"preferred|preferibles?|preferentemente|opcional(es)?|optional|sumara|suma|"
    r"would be great|ideally|idealmente|a favor)\b"
)
_REQ_RX = re.compile(
    r"\b(requisitos?|requirements?|requerimientos|excluyentes?|must[\s-]haves?|required|"
    r"requeridos?|indispensables?|imprescindibles?|qualifications|buscamos|necesitamos|"
    r"what you.{0,3}ll need|looking for|responsabilidades|responsibilities|conocimientos|"
    r"skills|stack|tecnologias|technologies|perfil)\b"
)
_IGNORE_RX = re.compile(
    r"\b(beneficios|benefits|ofrecemos|we offer|perks|sobre nosotros|about us|quienes somos)\b"
)


@dataclass
class JobSkill:
    skill: str
    category: str
    required: bool
    term: str
    count: int
    group: int = -1  # skills alternativas ("Django o FastAPI") comparten grupo


_ALT_GAP_RX = re.compile(r"^[\s(]*(?:o|u|or|/|\|)[\s)]*$")


def _alternative_groups(norm_text: str, hits: dict[str, SkillHit]) -> dict[str, int]:
    """Agrupa skills unidas por "o" / "or" / "/" ("React o Vue", "AWS/GCP")."""
    spans = sorted((s, e, skill) for skill, hit in hits.items() for s, e in hit.spans)
    parent = {skill: skill for skill in hits}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for (_, end_a, a), (start_b, _, b) in itertools.pairwise(spans):
        gap = norm_text[end_a:start_b]
        if a != b and "\n" not in gap and _ALT_GAP_RX.match(gap):
            parent[find(a)] = find(b)

    roots: dict[str, int] = {}
    groups: dict[str, int] = {}
    for skill in hits:
        root = find(skill)
        if root != skill or any(find(o) == root for o in hits if o != skill):
            groups[skill] = roots.setdefault(root, len(roots))
    return groups


def _line_index(text: str) -> tuple[list[str], list[int]]:
    lines = text.split("\n")
    starts, pos = [], 0
    for line in lines:
        starts.append(pos)
        pos += len(line) + 1
    return lines, starts


def extract_job_skills(job_text: str) -> list[JobSkill]:
    hits = extract_skills(job_text)
    norm = normalize(job_text)
    groups = _alternative_groups(norm, hits)
    lines, starts = _line_index(norm)
    line_of = {
        skill: [bisect.bisect_right(starts, p) - 1 for p in hit.positions]
        for skill, hit in hits.items()
    }
    lines_with_skills = {i for idxs in line_of.values() for i in idxs}

    kinds: list[str] = []
    section = "required"
    for idx, line in enumerate(lines):
        core = line.strip(" \t-•*·:>#|")
        if idx not in lines_with_skills:
            if len(core) <= 80:  # línea tipo encabezado: cambia la sección actual
                if _IGNORE_RX.search(core):
                    section = "ignore"
                elif _NICE_RX.search(core):
                    section = "nice"
                elif _REQ_RX.search(core):
                    section = "required"
            kinds.append(section)
        elif _NICE_RX.search(core):  # "Docker es un plus"
            kinds.append("nice")
        else:
            kinds.append(section)

    result: list[JobSkill] = []
    for skill, hit in hits.items():
        line_kinds = {kinds[i] for i in line_of[skill]}
        if "required" in line_kinds:
            required = True
        elif "nice" in line_kinds:
            required = False
        else:
            continue  # solo aparece en "beneficios"
        result.append(
            JobSkill(skill, SKILL_CATEGORY[skill], required, hit.term, hit.count, groups.get(skill, -1))
        )
    result.sort(key=lambda s: (not s.required, CATEGORIES.index(s.category), s.skill.lower()))
    return result


# ------------------------------------------------------------------ experiencia


_YEARS_RX = re.compile(
    r"(\d{1,2})(?:[.,]\d)?\s*(?:\+|o mas|or more)?\s*(?:(?:-|a|to)\s*\d{1,2}\s*)?\+?\s*"
    r"(?:anos|years?|yrs?)\b"
)
_MONTH = r"(?:[a-z]{3,10}\.?\s+(?:de\s+)?|\d{1,2}\s*[/.-]\s*)?"
_RANGE_RX = re.compile(
    rf"{_MONTH}((?:19|20)\d{{2}})\s*(?:-|–|—|a|al|to|hasta|until)\s*{_MONTH}"
    r"((?:19|20)\d{2}|actualidad|presente|present|current|actual|hoy|now|today|la fecha)"
)
_EXP_HEADER_RX = re.compile(
    r"\b(experiencia|experience|work history|employment|trayectoria|historial laboral)\b"
)
_OTHER_HEADER_RX = re.compile(
    r"\b(educacion|education|formacion|estudios|academic|cursos|courses|certificaciones|"
    r"certifications|proyectos|projects|voluntariado|volunteer)\b"
)


def extract_required_years(job_text: str) -> int | None:
    norm = normalize(job_text)
    for m in _YEARS_RX.finditer(norm):
        window = norm[max(0, m.start() - 40): m.end() + 60]
        if "experien" in window:
            years = int(m.group(1))
            if 0 < years <= 20:
                return years
    return None


def estimate_cv_years(cv_text: str, today: date | None = None) -> float | None:
    norm = normalize(cv_text)
    explicit = [
        int(m.group(1))
        for m in _YEARS_RX.finditer(norm)
        if "experien" in norm[m.end(): m.end() + 40] and 0 < int(m.group(1)) <= 40
    ]

    current_year = (today or date.today()).year
    intervals: list[tuple[int, int]] = []
    section = "unknown"
    for line in norm.split("\n"):
        core = line.strip(" \t-•*·:>#|")
        if len(core) <= 40 and not _RANGE_RX.search(core):
            if _EXP_HEADER_RX.search(core):
                section = "experience"
            elif _OTHER_HEADER_RX.search(core):
                section = "other"
        if section == "other":
            continue
        for m in _RANGE_RX.finditer(line):
            start = int(m.group(1))
            end = int(m.group(2)) if m.group(2).isdigit() else current_year
            if 1970 <= start <= end <= current_year + 1:
                intervals.append((start, end))

    range_years: float | None = None
    if intervals:
        intervals.sort()
        merged: list[list[int]] = []
        for s, e in intervals:
            if merged and s <= merged[-1][1]:
                merged[-1][1] = max(merged[-1][1], e)
            else:
                merged.append([s, e])
        range_years = float(sum(max(e - s, 0.5) for s, e in merged))

    if explicit:
        return float(max(max(explicit), range_years or 0))
    return range_years


_LEVEL_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("semi_senior", re.compile(r"\b(semi[\s-]?senior|semi[\s-]?sr|ssr|mid[\s-]level|mid[\s-]senior)\b")),
    ("lead", re.compile(r"\b(tech lead|team lead|lead developer|lead engineer|lider tecnico|"
                        r"principal engineer|staff engineer)\b")),
    ("trainee", re.compile(r"\b(trainee|intern|internship|pasante|pasantia|becario)\b")),
    ("junior", re.compile(r"\b(junior|jr)\b")),
    ("senior", re.compile(r"\b(senior|sr)\b")),
]


def detect_job_level(job_text: str) -> str | None:
    norm = normalize(job_text)
    best: tuple[int, str] | None = None
    for level, rx in _LEVEL_PATTERNS:
        m = rx.search(norm)
        if m:
            norm = norm[: m.start()] + " " * (m.end() - m.start()) + norm[m.end():]
            if best is None or m.start() < best[0]:
                best = (m.start(), level)
    return best[1] if best else None


def level_from_years(years: float | None) -> str | None:
    if years is None:
        return None
    if years < 1:
        return "trainee"
    if years < 2:
        return "junior"
    if years < 5:
        return "semi_senior"
    return "senior"


# --------------------------------------------------------------------- análisis


_EMAIL_RX = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_METRIC_RX = re.compile(
    r"\d+\s*%|\bx\s?\d+\b|\b\d+\s?x\b|\+\s?\d+|\b\d+\s*(?:usuarios|users|clientes|clients|"
    r"ventas|sales|ms|segundos|seconds|horas|hours|k|m)\b"
)


def score_level(score: int | None) -> str | None:
    if score is None:
        return None
    if score >= 80:
        return "excellent"
    if score >= 60:
        return "good"
    if score >= 40:
        return "fair"
    return "low"


def analyze_resume_profile(cv_text: str) -> dict:
    """Perfil liviano de un CV (para guardarlo en la base)."""
    hits = extract_skills(cv_text)
    skills = sorted(hits.values(), key=lambda h: (-h.count, h.skill.lower()))
    return {
        "skills": [h.skill for h in skills],
        "years_experience": estimate_cv_years(cv_text),
    }


def match_resume(cv_text: str, job_text: str, today: date | None = None) -> dict:
    cv_hits = extract_skills(cv_text)
    job_skills = extract_job_skills(job_text)
    cv_norm = normalize(cv_text)

    # Cada "unidad" es una skill suelta o un grupo de alternativas (cuenta como un requisito).
    units: list[list[JobSkill]] = []
    group_index: dict[int, int] = {}
    for js in job_skills:
        if js.group == -1:
            units.append([js])
        elif js.group in group_index:
            units[group_index[js.group]].append(js)
        else:
            group_index[js.group] = len(units)
            units.append([js])

    matched, missing = [], []
    total_weight = matched_weight = 0
    per_category: dict[str, list[int]] = {}
    for unit in units:
        required = any(js.required for js in unit)
        weight = REQUIRED_WEIGHT if required else NICE_WEIGHT
        total_weight += weight
        bucket = per_category.setdefault(unit[0].category, [0, 0])
        bucket[1] += 1
        found = [(js, cv_hits[js.skill]) for js in unit if js.skill in cv_hits]
        if found:
            matched_weight += weight
            bucket[0] += 1
            for js, hit in found:
                matched.append({
                    "skill": js.skill, "category": js.category, "required": required,
                    "cv_term": hit.term, "job_term": js.term,
                })
        else:
            missing.append({
                "skill": unit[0].skill, "category": unit[0].category, "required": required,
                "alternatives": [js.skill for js in unit[1:]],
            })

    job_skill_names = {js.skill for js in job_skills}
    extra = [
        {"skill": h.skill, "category": SKILL_CATEGORY[h.skill]}
        for h in sorted(cv_hits.values(), key=lambda h: (-h.count, h.skill.lower()))
        if h.skill not in job_skill_names
    ][:20]

    skills_score = round(100 * matched_weight / total_weight) if total_weight else None
    required_years = extract_required_years(job_text)
    cv_years = estimate_cv_years(cv_text, today)
    experience_score = None
    if required_years is not None and cv_years is not None:
        experience_score = min(100, round(100 * cv_years / required_years))

    if skills_score is None:
        score = None
    elif experience_score is None:
        score = skills_score
    else:
        score = round(SKILLS_SHARE * skills_score + EXPERIENCE_SHARE * experience_score)

    job_level = detect_job_level(job_text)
    cv_level = level_from_years(cv_years)
    cv_words = len(re.findall(r"\w+", cv_text))

    suggestions = _build_suggestions(
        score=score, matched=matched, missing=missing, required_years=required_years,
        cv_years=cv_years, job_level=job_level, cv_level=cv_level, cv_norm=cv_norm,
        cv_words=cv_words, has_job_skills=bool(job_skills),
    )

    return {
        "score": score,
        "level": score_level(score),
        "skills_score": skills_score,
        "experience_score": experience_score,
        "matched": matched,
        "missing": missing,
        "extra": extra,
        "categories": [
            {"category": c, "matched": v[0], "total": v[1]}
            for c, v in sorted(per_category.items(), key=lambda kv: CATEGORIES.index(kv[0]))
        ],
        "experience": {
            "required_years": required_years,
            "cv_years": cv_years,
            "job_level": job_level,
            "cv_level": cv_level,
        },
        "suggestions": suggestions,
        "stats": {
            "cv_words": cv_words,
            "job_skills": len(job_skills),
            "cv_skills": len(cv_hits),
            "required_skills": sum(1 for s in job_skills if s.required),
        },
    }


def _build_suggestions(
    *, score, matched, missing, required_years, cv_years, job_level, cv_level, cv_norm,
    cv_words, has_job_skills,
) -> list[dict]:
    out: list[dict] = []

    def add(code: str, priority: str, **params) -> None:
        out.append({"code": code, "priority": priority, "params": params})

    if not has_job_skills:
        add("no_job_skills", "high")

    missing_required = [m["skill"] for m in missing if m["required"]]
    missing_nice = [m["skill"] for m in missing if not m["required"]]
    if missing_required:
        add("missing_required", "high", skills=missing_required[:8])
    if required_years and cv_years is not None and cv_years < required_years:
        add("experience_gap", "high", required=required_years, cv=round(cv_years, 1))
    if required_years and cv_years is None:
        add("add_dates", "medium", required=required_years)
    if job_level and cv_level and LEVELS.index(job_level) - LEVELS.index(cv_level) >= 2:
        add("seniority_gap", "medium", job=job_level, cv=cv_level)

    mismatched = [
        {"cv": m["cv_term"], "job": m["job_term"]}
        for m in matched
        if normalize(m["cv_term"]) != normalize(m["job_term"])
    ]
    if mismatched:
        add("term_mismatch", "medium", pairs=mismatched[:6])
    if missing_nice:
        add("missing_nice", "medium", skills=missing_nice[:8])

    if not _METRIC_RX.search(cv_norm):
        add("add_metrics", "medium")
    if not _EMAIL_RX.search(cv_norm):
        add("add_email", "high")
    if "linkedin.com" not in cv_norm:
        add("add_linkedin", "low")
    if "github.com" not in cv_norm and "gitlab.com" not in cv_norm:
        add("add_github", "low")
    if cv_words < 150:
        add("cv_too_short", "low", words=cv_words)
    elif cv_words > 1100:
        add("cv_too_long", "low", words=cv_words)

    if score is not None and score >= 80:
        add("great_match", "low")

    order = {"high": 0, "medium": 1, "low": 2}
    out.sort(key=lambda s: order[s["priority"]])
    return out
