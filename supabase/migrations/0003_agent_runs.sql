create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  thread_id text not null unique,
  status text not null check (status in ('approved', 'discarded')),
  result jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists agent_runs_user_status_created_idx
  on public.agent_runs (user_id, status, created_at desc);

alter table public.agent_runs enable row level security;

drop policy if exists "read own agent runs" on public.agent_runs;
drop policy if exists "insert own agent runs" on public.agent_runs;
create policy "read own agent runs" on public.agent_runs
  for select to authenticated using (auth.uid() = user_id);
create policy "insert own agent runs" on public.agent_runs
  for insert to authenticated with check (auth.uid() = user_id);

grant select, insert on public.agent_runs to authenticated;
