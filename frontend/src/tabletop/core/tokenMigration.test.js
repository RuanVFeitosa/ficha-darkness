/** @jest-environment node */
import { webcrypto } from 'crypto';
import { projectLegacyCampaign } from './tokenMigration';
import { rehearseMigration, restoreRehearsal } from './migrationRehearsal';

const campaign = {
  id: 'camp',
  cenas: [{ id: 'a', mapasBatalha: [
    { id: 'floor', url: '/map.png', larguraGrade: 20, alturaGrade: 10 },
    { id: 'door', mapa3dId: 'hotel' },
  ] }],
  mapas3D: [{ id: 'hotel', spawnPoints: { tokens: { y: 3 } }, doorStates: { lobby: { open: true } } }],
  tokens: [{
    id: 'token', ficha_id: 'espiral:ana', posicoes: {
      'a:floor': { x: 25, y: 70 },
      '__estado:a:floor': { oculto: true, tamanho: 1.5, rotacao: 30 },
      '__estado:tabletop3d:hotel': { x: -2, z: 5, elevation: 1, scale: 0.35, audience: ['ana'], image: 'data:image/png;base64,AA==' },
    },
  }],
  membros: [{ ficha_id: 'espiral:ana' }], inimigos: [{ id: 'npc' }],
  turnoCombate: { revision: 4 }, iniciativas: { 'espiral:ana': 17 },
};

test('duas execuções geram a mesma projeção e restauram o JSON integral', async () => {
  const original = Object.getOwnPropertyDescriptor(global, 'crypto');
  if (!global.crypto?.subtle) Object.defineProperty(global, 'crypto', { configurable: true, value: webcrypto });
  try {
    const json = JSON.stringify(campaign, null, 2);
    const first = await rehearseMigration(json);
    expect(await rehearseMigration(json)).toEqual(first);
    expect(first.backup.json).toBe(json);
    expect(first.before).toEqual(first.after);
    expect(first.before).toMatchObject({ doors: 1, tokens: 1, positionKeys: 3, initiatives: 1, turnRevision: 4 });
    first.projection.instances[0].position.x = 999;
    expect(await restoreRehearsal(first.backup, 'camp')).toEqual(campaign);
    await expect(restoreRehearsal(first.backup, 'other')).rejects.toThrow('foreign-campaign');
    await expect(restoreRehearsal({ ...first.backup, json: json + ' ' }, 'camp')).rejects.toThrow('invalid-backup');
  } finally {
    if (original) Object.defineProperty(global, 'crypto', original);
    else delete global.crypto;
  }
});

test('preserva vínculo, visibilidade, escala e rotação sem copiar arte para as instâncias', () => {
  const { instances, issues } = projectLegacyCampaign(campaign);
  expect(issues).toEqual([]);
  expect(instances).toHaveLength(2);
  expect(instances[0]).toMatchObject({ position: { x: 5, y: 0, z: 7 }, sheetId: 'espiral:ana', hidden: true, scale: 1.5, rotation: 30 });
  expect(instances[1]).toMatchObject({ position: { x: -2, y: 4, z: 5 }, sheetId: 'espiral:ana', audience: ['ana'], scale: 0.35 });
  expect(JSON.stringify(instances)).not.toContain('base64');
});

function simulate(cenas, posicoes) {
  return projectLegacyCampaign({ ...campaign, cenas, tokens: [{ id: 't', posicoes }] });
}

test('um modelo usado em duas cenas exige escopo e nunca duplica a posição', () => {
  const scenes = [campaign.cenas[0], { ...campaign.cenas[0], id: 'b' }];
  const project = scope => simulate(scenes, { '__estado:tabletop3d:hotel': { x: 1, z: 4, ...scope } });
  expect(project({})).toMatchObject({ instances: [], issues: [{ code: 'ambiguous-key' }] });
  expect(project({ sceneId: 'b' }).instances.map(item => item.mapKey)).toEqual([JSON.stringify(['camp', 'b', 'map', 'door'])]);
  expect(project({ sceneId: 'a', mapId: 'hall' }).issues[0].code).toBe('scope-mismatch');
  expect(project({ campaignId: 'other' }).instances).toEqual([]);
});

test('detecta colisão das chaves antigas com dois-pontos e posições órfãs', () => {
  const scenes = [{ id: 'a:b', mapasBatalha: [{ id: 'c', url: 'one' }] }, { id: 'a', mapasBatalha: [{ id: 'b:c', url: 'two' }] }];
  const result = simulate(scenes, { 'a:b:c': { x: 5, y: 7 }, 'deleted:map': { x: 1, y: 1 } });
  expect(result.instances).toEqual([]);
  expect(result.issues.map(i => i.code)).toEqual(['ambiguous-key', 'unknown-key']);
});

test('não confunde IDs repetidos de token com instâncias distintas da mesma ficha', () => {
  const token = campaign.tokens[0];
  expect(projectLegacyCampaign({ ...campaign, tokens: [token, token] }).instances).toEqual([]);
  const result = projectLegacyCampaign({ ...campaign, tokens: [token, { ...token, id: 'second' }] });
  expect(new Set(result.instances.map(t => t.key)).size).toBe(4);
});

test('adapta posição global antiga somente com destino plano único', () => {
  const state = { ...campaign, tokens: [{ id: 't', x: 50, y: 75, posicoes: { '__estado:global': { removido: true } } }] };
  expect(projectLegacyCampaign(state).instances[0]).toMatchObject({ position: { x: 10, y: 0, z: 7.5 }, removed: true });
  const result = projectLegacyCampaign({ ...state, cenas: [...state.cenas, { id: 'b', mapa_url: 'two' }] });
  expect(result.issues[0].code).toBe('ambiguous-root');
  expect(result.instances).toEqual([]);
});

test('não aplica a posição global de uma mídia excluída ao único mapa restante', () => {
  const state = { ...campaign, tokens: [{ id: 't', x: 50, y: 75, posicoes: { 'a:old': { x: 50, y: 75 } } }] };
  expect(projectLegacyCampaign(state)).toMatchObject({ instances: [], issues: [{ code: 'unknown-key' }] });
});

test('sinaliza grade inválida e conflito entre imagem e mapa mesmo sem tokens', () => {
  const cenas = [{ id: 's', imagensCena: [{ id: 'image', url: '/foto' }], mapasBatalha: [
    { id: 'image', url: '/mapa' }, { id: 'grid', url: '/grid', alturaGrade: -2 },
  ] }];
  expect(projectLegacyCampaign({ id: 'test', cenas, tokens: [] }).issues.map(issue => issue.code))
    .toEqual(['ambiguous-media', 'invalid-grid']);
});
