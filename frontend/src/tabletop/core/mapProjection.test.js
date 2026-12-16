import { frameMap, onFloor, project, publicAssets } from './mapProjection';
import { viewSource } from '../mapViews';

const bounds = { min: [-13, -2, -7], max: [4, 5, 2] };
test.each(['iso', 'top'])('%s enquadra os cantos do volume cortado e recupera o ponto no piso', mode => {
  const view = frameMap(bounds, mode, 1024, -1.2, 3);
  for (const x of [-13, 4]) for (const z of [-7, 2]) for (const y of [-2, 3]) {
    const { u, v } = project(view, { x, y, z });
    expect(Math.min(u, v, view.width - u, view.height - v)).toBeGreaterThan(39);
  }
  const { u, v } = project(view, { x: -8, y: -1.2, z: 0.7 });
  const point = onFloor(view, u, v);
  expect(point.x).toBeCloseTo(-8);
  expect(point.y).toBe(-1.2);
  expect(point.z).toBeCloseTo(0.7);
});
test('rejeita piso acima do corte e dimensões inválidas', () => {
  expect(() => frameMap(bounds, 'iso', 2048, 4, 3)).toThrow();
  expect(() => frameMap(bounds, 'top', 8000, 0)).toThrow();
});
test('a captura exclui anotações, UV e objetos privados e invalida a versão quando a cena muda', () => {
  const item = { instanceId: 'base', asset: { fileUrlPersistida: 'arquivo', fileUrl: 'blob:1' } };
  const map = { assets: [item, { ...item, instanceId: 'uv', uvOnly: true },
    { instanceId: 'note', asset: { kind: 'annotation' } }, { ...item, instanceId: 'group' },
    { ...item, instanceId: 'hidden' }], exploration: { visibility: { group: { audience: ['a'] }, hidden: { hidden: true } } } };
  expect(publicAssets(map)).toEqual([item]);
  const first = viewSource(map, 'scene');
  item.asset.fileUrl = 'blob:2';
  expect(viewSource(map, 'scene')).toEqual(first);
  item.rotation = 1;
  expect(viewSource(map, 'scene')).not.toEqual(first);
  expect(viewSource(map, 'other').key).not.toBe(first.key);
});
