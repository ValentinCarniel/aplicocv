# AplicoCV — ATS Resume Matcher & Job Tracker

> Compará tu CV con una oferta laboral como lo haría un ATS, descubrí qué skills te faltan y organizá tu búsqueda laboral IT en un tablero Kanban con métricas reales — **100% directo, sin login**.  
> **Bilingual UI (ES / EN)** · **Zero-friction Workspace** · **Auto-seeded Sample Data**

---

## Features

- **ATS Resume Matcher:**
  - Subí tu CV en **PDF** (`pypdf`, validación de tamaño, cifrado y PDF escaneado) o pegá texto plano.
  - Motor de matching en Python con **+200 skills** y sinónimos ES/EN (`JS` → `JavaScript`, `Postgres` → `PostgreSQL`), límites de palabra (`Java` ≠ `JavaScript`, `React Native` ≠ `React`), patrones *case-sensitive* para términos ambiguos (`Go`, `C`, `R`, `SOLID`) y agrupación de alternativas (`Django o FastAPI`).
  - Separa **requisitos obligatorios** vs **deseables** (ignorando beneficios), estima años de experiencia y seniority, y genera sugerencias accionables.
- **Job Tracker Kanban (acceso directo en 1 clic):**
  - Drag & drop con `@dnd-kit` entre 6 etapas (*Guardada → Postulado → Entrevista RR.HH. → Técnica → Oferta / Rechazado*).
  - Cada visitante recibe automáticamente su propio espacio aislado en **PostgreSQL (Supabase)** con 11 postulaciones de ejemplo y un CV precargado, con botones para restablecer ejemplos o empezar de cero.
- **Dashboard de métricas:**
  - Embudo de conversión, tasa de respuesta, match promedio, actividad semanal y skills más demandadas.
- **Bilingüe (ES / EN):** cambio instantáneo de idioma en toda la aplicación.

---

## Architecture

```mermaid
flowchart LR
    U["Usuario / Reclutador"] --> FE["React 19 + Vite + Tailwind (Vercel)"]
    FE -->|"REST + X-Workspace-Id"| API["FastAPI Serverless (Vercel /api/*)"]
    API -->|"SQLAlchemy 2 + psycopg"| DB[("PostgreSQL (Supabase)")]
```

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, dnd-kit, i18next, Lucide |
| **Backend** | Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2, `psycopg` v3, `pypdf` |
| **Database** | PostgreSQL on Supabase (JSONB + GIN index, triggers, SQL views, RLS lock-down) |
| **Deploy & CI** | Vercel (SPA + Python Serverless Functions), GitHub Actions (`ruff`, `pytest`, `oxlint`, `tsc`, `vite build`) |

---

## API Overview

Documentación interactiva (Swagger UI) disponible en `/api/docs`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Estado del servicio y base de datos |
| `POST` | `/api/analyze` | Analiza un CV (PDF o texto) contra una oferta |
| `POST` | `/api/workspace/init` \| `/reset` \| `/clear` | Inicializa, restablece ejemplos o vacía el espacio del visitante |
| `GET` / `POST` / `DELETE` | `/api/resumes` | Gestiona los CVs guardados |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/applications` | CRUD de postulaciones |
| `POST` | `/api/applications/{id}/move` | Mueve y reordena tarjetas del Kanban |
| `POST` / `GET` | `/api/applications/{id}/analyze` & `/analysis` | Calcula o consulta el análisis de una oferta contra un CV |
| `GET` | `/api/stats` | Embudo, tasa de respuesta, actividad semanal y top skills |

---

## Local Setup

```bash
# 1. Backend (si no configurás DATABASE_URL, usa SQLite local automáticamente)
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn backend.main:app --reload --port 8000

# 2. Frontend
cd frontend
npm install
npm run dev
```

En Windows podés iniciar ambos en un paso con `.\dev.ps1`.

### Tests & Lint
```bash
ruff check backend api && pytest
cd frontend && npm run lint && npm run build
```

---

## Deploy (Supabase + Vercel)

1. **Supabase:** creá un proyecto gratis, abrí **SQL Editor**, pegá y ejecutá [`supabase/schema.sql`](supabase/schema.sql).
2. **Vercel:** importá el repo y configurá la variable `DATABASE_URL` (connection string del *Transaction pooler* de Supabase, puerto `6543`).

---

## License

MIT
