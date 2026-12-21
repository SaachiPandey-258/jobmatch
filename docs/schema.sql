-- JobMatch bootstrap schema for a new Supabase project.
-- Consolidated from checked-in migrations and current application queries.
-- Apply in the Supabase SQL editor before running ingest scripts.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(), source text not null, external_id text not null,
  company text not null, title text not null,
  type text not null check (type in ('internship', 'full_time', 'other')),
  location text, work_mode text check (work_mode in ('onsite', 'hybrid', 'remote')),
  stipend_min integer, stipend_max integer, jd_text text not null, apply_url text not null,
  deadline date, posted_at timestamptz, skills text[] not null default '{}',
  is_active boolean not null default true, fetched_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete cascade,
  embedding extensions.vector(768), embedded_hash text,
  role_family text not null default 'other', skills_hash text,
  unique (source, external_id)
);
create index if not exists jobs_type_active_idx on public.jobs (type, is_active);
create index if not exists jobs_embedding_idx on public.jobs using hnsw (embedding extensions.vector_cosine_ops);
alter table public.jobs enable row level security;
drop policy if exists "read shared and own jobs" on public.jobs;
create policy "read shared and own jobs" on public.jobs for select to authenticated
  using (user_id is null or user_id = auth.uid());
drop policy if exists "insert own pasted jobs" on public.jobs;
create policy "insert own pasted jobs" on public.jobs for insert to authenticated
  with check (source = 'pasted' and user_id = auth.uid());
grant select, insert on public.jobs to authenticated;
grant all on public.jobs to service_role;

create table if not exists public.job_skills (
  job_id uuid not null references public.jobs(id) on delete cascade,
  skill text not null, importance text not null check (importance in ('required', 'preferred')),
  primary key (job_id, skill)
);
create index if not exists job_skills_skill_idx on public.job_skills (skill);
alter table public.job_skills enable row level security;
drop policy if exists "signed-in users can read job skills" on public.job_skills;
create policy "signed-in users can read job skills" on public.job_skills for select to authenticated using (true);
grant select on public.job_skills to authenticated;
grant all on public.job_skills to service_role;

create or replace view public.skill_demand_by_family with (security_invoker = true) as
with family_totals as (
  select j.role_family as family, count(distinct j.id)::integer as family_jobs
  from public.jobs j
  where j.is_active and j.user_id is null
  group by j.role_family
), skill_totals as (
  select j.role_family as family, s.skill,
    count(distinct j.id)::integer as jobs_count,
    (count(distinct j.id) filter (where s.importance = 'required'))::integer as required_count
  from public.jobs j
  join public.job_skills s on s.job_id = j.id
  where j.is_active and j.user_id is null
  group by j.role_family, s.skill
)
select s.family, s.skill, s.jobs_count, s.required_count, f.family_jobs
from skill_totals s join family_totals f using (family);
grant select on public.skill_demand_by_family to authenticated;
grant all on public.skill_demand_by_family to service_role;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text, skills text[] not null default '{}',
  education jsonb not null default '[]', experience jsonb not null default '[]',
  projects jsonb not null default '[]', certifications jsonb not null default '[]',
  locations text[] not null default '{}', work_modes text[] not null default '{}',
  job_types text[] not null default '{}', min_stipend integer,
  suggested_roles jsonb not null default '[]', onboarded boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;

create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null, file_name text, raw_text text not null, parsed jsonb, hash text not null,
  created_at timestamptz not null default now(), unique (user_id, hash)
);
alter table public.resumes enable row level security;
drop policy if exists "own resumes" on public.resumes;
create policy "own resumes" on public.resumes for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.resumes to authenticated;
grant all on public.resumes to service_role;

create table if not exists public.desired_roles (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, source text not null check (source in ('suggested', 'user')),
  created_at timestamptz not null default now(), unique (user_id, title)
);
alter table public.desired_roles enable row level security;
drop policy if exists "own roles" on public.desired_roles;
create policy "own roles" on public.desired_roles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.desired_roles to authenticated;
grant all on public.desired_roles to service_role;

create table if not exists public.fit_scores (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  profile_hash text not null, jd_hash text not null, score integer not null, result jsonb not null,
  created_at timestamptz not null default now(), unique (user_id, job_id, profile_hash, jd_hash)
);
alter table public.fit_scores enable row level security;
drop policy if exists "own fit scores" on public.fit_scores;
create policy "own fit scores" on public.fit_scores for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.fit_scores to authenticated;
grant all on public.fit_scores to service_role;

create table if not exists public.tailored_resumes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  profile_hash text not null, jd_hash text not null, resume jsonb not null, report jsonb not null,
  created_at timestamptz not null default now(), unique (user_id, job_id, profile_hash, jd_hash)
);
alter table public.tailored_resumes enable row level security;
drop policy if exists "own tailored resumes" on public.tailored_resumes;
create policy "own tailored resumes" on public.tailored_resumes for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.tailored_resumes to authenticated;
grant all on public.tailored_resumes to service_role;

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  thread_id text not null unique, status text not null check (status in ('approved', 'discarded')),
  result jsonb not null, created_at timestamptz not null default now()
);
create index if not exists agent_runs_user_status_created_idx on public.agent_runs (user_id, status, created_at desc);
alter table public.agent_runs enable row level security;
drop policy if exists "read own agent runs" on public.agent_runs;
create policy "read own agent runs" on public.agent_runs for select to authenticated using (auth.uid() = user_id);
drop policy if exists "insert own agent runs" on public.agent_runs;
create policy "insert own agent runs" on public.agent_runs for insert to authenticated with check (auth.uid() = user_id);
grant select, insert on public.agent_runs to authenticated;
grant all on public.agent_runs to service_role;

insert into storage.buckets (id, name, public) values ('resumes', 'resumes', false)
  on conflict (id) do nothing;
drop policy if exists "own resume files" on storage.objects;
create policy "own resume files" on storage.objects for all to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.match_jobs(
  query_embedding extensions.vector(768), match_count integer default 10,
  p_type text default null, p_location text default null
)
returns table (id uuid, title text, company text, location text, type text, work_mode text, similarity double precision)
language sql stable
as $$
  select j.id, j.title, j.company, j.location, j.type, j.work_mode,
    1 - (j.embedding <=> query_embedding) as similarity
  from public.jobs j
  where j.is_active and j.user_id is null and j.embedding is not null
    and (p_type is null or j.type = p_type)
    and (p_location is null or j.location ilike '%' || p_location || '%')
  order by j.embedding <=> query_embedding
  limit greatest(1, least(match_count, 100));
$$;
grant execute on function public.match_jobs(extensions.vector, integer, text, text) to authenticated;
