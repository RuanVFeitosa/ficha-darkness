-- As contas do painel são independentes de auth.users. Mesas antigas ficam
-- sob responsabilidade do proprietário até a atribuição pelo painel.
alter table public.campanhas add column lobby_mestre uuid references public.darkness_mestres(id);
alter table public.campanhas add column lobby_sinopse text check (length(lobby_sinopse) <= 6000);
alter table public.membros_campanha
  add column lobby_jogador text check (length(lobby_jogador) <= 60),
  add column lobby_retrato text check (length(lobby_retrato) <= 16000 and lobby_retrato like 'data:image/jpeg;base64,%');

create function public.proteger_mestre_lobby() returns trigger language plpgsql
set search_path = '' as $$
begin
  if current_user not in ('service_role','postgres') then
    if tg_op = 'INSERT' then
      new.lobby_mestre := null;
      new.lobby_sinopse := null;
    elsif new.lobby_mestre is distinct from old.lobby_mestre or new.lobby_sinopse is distinct from old.lobby_sinopse then
      raise exception 'Atribuição restrita ao servidor';
    end if;
  end if;
  return new;
end $$;
create trigger proteger_mestre_lobby before insert or update on public.campanhas
for each row execute function public.proteger_mestre_lobby();

alter table public.membros_campanha add constraint lobby_vinculo unique (campanha_id,id,ficha_id);
create table public.lobby_acessos (
  campanha_id uuid not null,
  membro_id uuid primary key,
  ficha_id text not null,
  chave_hash text not null,
  foreign key (campanha_id,membro_id,ficha_id)
    references public.membros_campanha(campanha_id,id,ficha_id) on delete cascade
);
create table public.lobby_materiais (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  tipo text not null check (tipo in ('Suplemento','Homebrew')),
  titulo text not null check (length(titulo) between 1 and 100),
  texto text not null check (length(texto) between 1 and 30000),
  dados text not null default '',
  criado_em timestamptz not null default now()
);
create index lobby_materiais_ordem on public.lobby_materiais(campanha_id, criado_em desc);
alter table public.lobby_acessos enable row level security;
alter table public.lobby_materiais enable row level security;
revoke all on table public.lobby_acessos, public.lobby_materiais from public, anon, authenticated;
grant select,insert,update,delete on table public.lobby_acessos, public.lobby_materiais to service_role;
