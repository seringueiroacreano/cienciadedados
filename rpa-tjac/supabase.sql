create table if not exists public.qualidade_tjac_snapshot (
  id text primary key,
  dados jsonb not null check (jsonb_typeof(dados) = 'object')
);

alter table public.qualidade_tjac_snapshot enable row level security;
revoke all on public.qualidade_tjac_snapshot from anon, authenticated;
grant select on public.qualidade_tjac_snapshot to anon, authenticated;
grant select, insert, update on public.qualidade_tjac_snapshot to service_role;

drop policy if exists qualidade_tjac_snapshot_read on public.qualidade_tjac_snapshot;
create policy qualidade_tjac_snapshot_read on public.qualidade_tjac_snapshot
  for select to anon, authenticated using (id = '2026');
