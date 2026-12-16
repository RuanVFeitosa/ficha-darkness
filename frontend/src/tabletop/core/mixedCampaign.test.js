import {
  ativarCena, buscarCampanhaPorCodigo, chavePosicaoMapa, definirIniciativa,
  moverToken, obterEstadoToken3D, salvarCena, salvarEstadoToken3D,
  salvarMapas3DCampanha, vincularFicha,
} from '../../services/mesaApi';
import { activeDestination } from './sceneCatalog';
import { projectLegacyCampaign } from './tokenMigration';

jest.mock('../../services/supabase', () => ({ supabaseConfigurado: false }));
jest.mock('../../services/mediaStorage', () => ({ mediaStorage: {} }));
jest.mock('../../services/masterAccounts', () => ({}));

test('a demo restaura o mesmo token e a iniciativa ao alternar 2D → 3D → 2D', async () => {
  const load = () => buscarCampanhaPorCodigo('DARK26');
  const sheet = 'espiral:ana';
  await vincularFicha('demo', sheet, { nome: 'Ana' });
  await definirIniciativa('demo', sheet, 17);
  await salvarMapas3DCampanha('demo', [{ id: 'hall', nome: 'Saguão', assets: [] }]);
  const scene = await salvarCena('demo', {
    nome: 'Hotel',
    mapasBatalha: [
      { id: 'floor', nome: 'Planta', url: '/planta.png', larguraGrade: 15, alturaGrade: 8 },
      { id: 'link', nome: 'Saguão', url: '', origem: 'tabletop3d', mapa3dId: 'hall' },
    ],
  });
  await ativarCena('demo', scene.id, 'mapa', 'floor');
  const first = await load();
  const floor = activeDestination(first, { sheetId: sheet });
  expect(floor).toMatchObject({ source: '2d', grid: { columns: 15, rows: 8 } });
  const token = first.tokens.find(item => item.ficha_id === sheet);
  await moverToken(token.id, 21, 73, chavePosicaoMapa(scene.id, floor.mediaId));

  await ativarCena('demo', scene.id, 'cena', 'link');
  const hall = activeDestination(await load(), { sheetId: sheet });
  expect(hall).toMatchObject({ source: '3d', modelId: 'hall' });
  await salvarEstadoToken3D(token.id, hall.modelId, { x: 2, z: 7, elevation: 3 });

  await ativarCena('demo', scene.id, 'mapa', 'floor');
  const last = await load();
  expect(last.id).toBe(first.id);
  expect(activeDestination(last, { sheetId: sheet })).toEqual(floor);
  expect(last.iniciativas[sheet]).toBe(17);
  const restored = last.tokens.filter(item => item.ficha_id === sheet);
  expect(restored).toHaveLength(1);
  expect(restored[0]).toMatchObject({ id: token.id, x: 21, y: 73 });
  expect(obterEstadoToken3D(restored[0], 'hall')).toMatchObject({ x: 2, z: 7, elevation: 3 });
  const { instances, issues } = projectLegacyCampaign(last);
  expect(issues.filter(item => item.tokenId === token.id)).toEqual([]);
  const player = instances.filter(item => item.tokenId === token.id);
  expect(player).toHaveLength(2);
  expect(player.find(item => item.mapKey === floor.key).position).toEqual({ x: 3.15, y: 0, z: 5.84 });
  expect(player.find(item => item.mapKey === hall.key).position).toEqual({ x: 2, y: 3, z: 7 });
});
