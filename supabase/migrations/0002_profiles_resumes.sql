create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  skills text[] not null default '{}',
  locations text[] not null default '{}',
  work_modes text[] not null default '{}',
  job_types text[] not null default '{}',
  min_stipend integer,
  onboarded boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null,
  file_name text,
  raw_text text not null,
  parsed jsonb,
  hash text not null,
  created_at timestamptz not null default now(),
  unique (user_id, hash)
);

create table public.desired_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source text not null check (source in ('suggested', 'user')),
  created_at timestamptz not null default now(),
  unique (user_id, title)
);

alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.desired_roles enable row level security;

create policy "own profile" on public.profiles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own resumes" on public.resumes for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own roles" on public.desired_roles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', false)
on conflict (id) do nothing;

create policy "own resume files" on storage.objects for all to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);


grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.resumes to authenticated;
grant select, insert, update, delete on public.desired_roles to authenticated;

alter table public.profiles
  add column if not exists suggested_roles jsonb not null default '[]';


create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  external_id text not null,
  company text not null,
  title text not null,
  type text not null check (type in ('internship', 'full_time', 'other')),
  location text,
  work_mode text check (work_mode in ('onsite', 'hybrid', 'remote')),
  stipend_min integer,
  stipend_max integer,
  jd_text text not null,
  apply_url text not null,
  deadline date,
  posted_at timestamptz,
  skills text[] not null default '{}',
  is_active boolean not null default true,
  fetched_at timestamptz not null default now(),
  unique (source, external_id)
);

create index jobs_type_active_idx on public.jobs (type, is_active);

alter table public.jobs enable row level security;
create policy "signed-in users can read jobs" on public.jobs
  for select to authenticated using (true);

grant select on public.jobs to authenticated;
grant all on public.jobs to service_role;


-- Pasted job descriptions belong to one user
alter table public.jobs
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

drop policy if exists "signed-in users can read jobs" on public.jobs;
create policy "read shared and own jobs" on public.jobs
  for select to authenticated using (user_id is null or user_id = auth.uid());
create policy "insert own pasted jobs" on public.jobs
  for insert to authenticated
  with check (source = 'pasted' and user_id = auth.uid());
grant insert on public.jobs to authenticated;

create table public.fit_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  profile_hash text not null,
  jd_hash text not null,
  score integer not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, job_id, profile_hash, jd_hash)
);

alter table public.fit_scores enable row level security;
create policy "own fit scores" on public.fit_scores for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.fit_scores to authenticated;