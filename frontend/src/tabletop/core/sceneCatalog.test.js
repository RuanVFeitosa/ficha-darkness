import { activeDestination, sceneCatalog } from './sceneCatalog';

const scene = {
  id: 's:1', nome: 'Estação', imagens_cena: [{ id: 'foto', url: '/estacao.webp' }],
  mapas_batalha: [
    { id: 'planta', url: '/piso.png', larguraGrade: 20, alturaGrade: 9, exibirGrade: false },
    { id: 'volume', origem: 'tabletop3d', mapa3dId: 'galpao', url: '' },
  ],
  cena_especial: { ativo: true, midiaUrl: '/abertura.mp4' },
};
const campaign = {
  id: 'c', cenas: [scene], mapas_3d: [{ id: 'galpao', assets: [{ fileUrl: '/map.glb' }] }],
  cena_ativa_id: scene.id, modo: 'mapa', midia_ativa_id: 'planta',
};

test('a origem depende da mídia ativa, inclusive na publicação legada do criador 3D', () => {
  expect(activeDestination(campaign)).toMatchObject({
    source: '2d', grid: { columns: 20, rows: 9, visible: false },
  });
  for (const modo of ['cena', 'mapa']) {
    expect(activeDestination({ ...campaign, modo, midiaAtivaId: 'volume' }))
      .toMatchObject({ source: '3d', modelId: 'galpao' });
  }
  expect(activeDestination({ ...campaign, midiaAtivaId: 'foto' }).source).toBe('image');
  expect(activeDestination({ ...campaign, modo: 'especial', midiaAtivaId: 'especial:2' }))
    .toMatchObject({ kind: 'special', presentationId: 'especial:2' });
  expect(activeDestination({ ...campaign, midiaAtivaId: null }).mediaId).toBe('planta');
});

test('mantém ordem e vínculos independentes sem duplicar o conteúdo de mídia', () => {
  const state = { ...campaign, cenas: [scene, { ...scene, id: 's' }] };
  const original = JSON.stringify(state);
  const catalog = sceneCatalog(state);
  expect(catalog[0].entries.map(item => item.kind)).toEqual(['image', 'map', 'map', 'special']);
  expect(new Set(catalog.flatMap(item => item.entries.map(entry => entry.key))).size).toBe(8);
  expect(JSON.stringify(catalog)).not.toMatch(/\.glb|\.png|\.webp|\.mp4/);
  expect(sceneCatalog(state)).toEqual(catalog);
  expect(JSON.stringify(state)).toBe(original);
});

test('restrição é aplicada antes da resolução e não expõe o nome da cena', () => {
  const state = { ...campaign, cenas: [{ ...scene, visualizar_todos: false, jogadores_visiveis: ['p'] }] };
  expect(sceneCatalog(state, { sheetId: 'outro' })).toEqual([]);
  expect(activeDestination(state)).toEqual({ issue: 'unavailable-scene' });
  expect(activeDestination(state, { sheetId: 'p' }).source).toBe('2d');
  expect(activeDestination(state, { master: true }).source).toBe('2d');
});

test('bancos antigos e arrays editados têm a mesma precedência da mesa', () => {
  const state = { id: 'demo', cenaAtivaId: 'a', cenas: [{ id: 'a', mapa_url: '/map.png', largura_grade: 18 }] };
  expect(activeDestination(state)).toMatchObject({ mediaId: 'mapa-a-1', grid: { columns: 18, rows: 8 } });
  const empty = { ...scene, mapasBatalha: [], imagensCena: [], cenaEspecial: null };
  expect(activeDestination({ ...campaign, cenas: [empty], midiaAtivaId: null })).toEqual({ issue: 'empty-scene' });
});

test('não substitui mídia explícita ausente, ambígua ou com referência quebrada', () => {
  const target = { ...campaign, midiaAtivaId: 'volume' };
  expect(activeDestination({ ...target, mapas3D: [] }).issue).toBe('missing-model');
  expect(activeDestination({ ...target, mapas3D: [...campaign.mapas_3d, ...campaign.mapas_3d] }).issue).toBe('duplicate-model');
  expect(activeDestination({ ...target, midiaAtivaId: 'antiga' }).issue).toBe('unavailable-media');
  expect(activeDestination({ ...target, cenas: [scene, scene] }).issue).toBe('duplicate-id');
  const collision = { ...scene, imagensCena: [{ id: 'volume', url: '/outro.png' }] };
  expect(activeDestination({ ...target, cenas: [collision] }).issue).toBe('ambiguous-media');
  const invalid = { ...scene, mapasBatalha: [{ url: '/sem-id.png' }] };
  expect(activeDestination({ ...target, cenas: [invalid], midiaAtivaId: null }).issue).toBe('missing-id');
});
