create table public.ordem_criaturas_mestre (
  mestre_id text not null,
  -- O proprietário usa a identidade fixa 'owner' e não tem cadastro em darkness_mestres.
  cadastro_id uuid generated always as (nullif(mestre_id, 'owner')::uuid) stored
    references public.darkness_mestres(id) on delete cascade,
  id text not null check (id ~ '^custom-[a-zA-Z0-9_-]{1,100}$'),
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  versao uuid not null default gen_random_uuid(),
  atualizado_em timestamptz not null default now(),
  primary key (mestre_id, id)
);

create index ordem_criaturas_cadastro_idx on public.ordem_criaturas_mestre (cadastro_id);
alter table public.ordem_criaturas_mestre enable row level security;
revoke all on public.ordem_criaturas_mestre from public, anon, authenticated;
grant select, insert, update, delete on public.ordem_criaturas_mestre to service_role;
