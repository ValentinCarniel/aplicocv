-- =====================================================================
-- AplicoCV - Esquema PostgreSQL para Supabase
-- Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run
-- Es idempotente: se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Espacios de trabajo (uno por visitante, identificado por UUID)
-- ---------------------------------------------------------------------
create table if not exists public.workspaces (
    id         uuid primary key,
    created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CVs guardados (se guarda el texto extraído, no el archivo binario)
-- ---------------------------------------------------------------------
create table if not exists public.resumes (
    id               uuid primary key default gen_random_uuid(),
    user_id          uuid not null references public.workspaces (id) on delete cascade,
    title            varchar(120) not null,
    file_name        varchar(255),
    extracted_text   text not null,
    skills           jsonb not null default '[]'::jsonb,
    years_experience double precision check (years_experience >= 0),
    created_at       timestamptz not null default now()
);

create index if not exists resumes_user_created_idx
    on public.resumes (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- Postulaciones (tablero Kanban)
-- ---------------------------------------------------------------------
create table if not exists public.applications (
    id              uuid primary key default gen_random_uuid(),
    user_id         uuid not null references public.workspaces (id) on delete cascade,
    company         varchar(120) not null,
    role            varchar(120) not null,
    job_url         text,
    location        varchar(120),
    job_description text not null default '',
    salary_min      integer check (salary_min >= 0),
    salary_max      integer check (salary_max >= 0),
    currency        varchar(3),
    status          varchar(20) not null default 'saved'
                    check (status in ('saved', 'applied', 'hr_interview', 'technical', 'offer', 'rejected')),
    position_index  integer not null default 0,
    notes           text,
    job_skills      jsonb not null default '[]'::jsonb,
    match_score     smallint check (match_score between 0 and 100),
    applied_at      date,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now(),
    constraint applications_salary_range
        check (salary_min is null or salary_max is null or salary_max >= salary_min)
);

-- Orden de las tarjetas dentro de cada columna del Kanban
create index if not exists applications_board_idx
    on public.applications (user_id, status, position_index);
-- Estadísticas por semana
create index if not exists applications_applied_idx
    on public.applications (user_id, applied_at);
-- Búsquedas por skill dentro del JSON (ej: job_skills ? 'Python')
create index if not exists applications_job_skills_gin
    on public.applications using gin (job_skills);

-- ---------------------------------------------------------------------
-- Historial de análisis CV vs. oferta
-- ---------------------------------------------------------------------
create table if not exists public.analyses (
    id             uuid primary key default gen_random_uuid(),
    user_id        uuid not null references public.workspaces (id) on delete cascade,
    resume_id      uuid references public.resumes (id) on delete set null,
    application_id uuid references public.applications (id) on delete cascade,
    score          smallint check (score between 0 and 100),
    result         jsonb not null,
    created_at     timestamptz not null default now()
);

create index if not exists analyses_application_idx
    on public.analyses (application_id, created_at desc);
create index if not exists analyses_user_idx
    on public.analyses (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists applications_set_updated_at on public.applications;
create trigger applications_set_updated_at
    before update on public.applications
    for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security: habilitado sin políticas públicas para que nadie
-- pueda acceder directamente con la clave anon de Supabase; todo el
-- tráfico pasa exclusivamente por el backend FastAPI.
-- ---------------------------------------------------------------------
alter table public.workspaces   enable row level security;
alter table public.resumes      enable row level security;
alter table public.applications enable row level security;
alter table public.analyses     enable row level security;

-- ---------------------------------------------------------------------
-- Vista analítica: embudo de conversión por espacio de trabajo
-- ---------------------------------------------------------------------
create or replace view public.application_funnel
with (security_invoker = true) as
select
    user_id,
    count(*)                                                                 as total,
    count(*) filter (where status <> 'saved')                                as applied,
    count(*) filter (where status in ('hr_interview', 'technical', 'offer')) as interviews,
    count(*) filter (where status in ('technical', 'offer'))                 as technical,
    count(*) filter (where status = 'offer')                                 as offers,
    round(avg(match_score))::int                                             as avg_match_score
from public.applications
group by user_id;
