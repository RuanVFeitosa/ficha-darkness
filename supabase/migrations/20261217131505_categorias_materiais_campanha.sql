alter table public.lobby_materiais
  add column categoria text not null default 'Outros'
    check (categoria in ('Origens', 'Classes', 'Poderes', 'Rituais', 'Habilidades', 'Criaturas', 'Outros')),
  add column fonte text check (length(fonte) <= 255),
  add column pagina integer check (pagina > 0),
  add column importacao text check (importacao ~ '^[a-f0-9]{64}$'),
  add constraint lobby_materiais_importacao unique (campanha_id, importacao);
