create table if not exists public.qualidade_tjac_snapshot (
  id text primary key,
  dados jsonb not null check (jsonb_typeof(dados) = 'object')
);

alter table public.qualidade_tjac_snapshot enable row level security;
revoke all on public.qualidade_tjac_snapshot from public, anon, authenticated;
grant select, insert, update on public.qualidade_tjac_snapshot to service_role;
