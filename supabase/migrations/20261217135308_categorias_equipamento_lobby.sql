alter table public.lobby_materiais
  drop constraint lobby_materiais_categoria_check,
  add constraint lobby_materiais_categoria_check check (categoria in ('Origens', 'Classes', 'Poderes', 'Rituais', 'Habilidades', 'Criaturas', 'Itens', 'Armas', 'Outros'));
