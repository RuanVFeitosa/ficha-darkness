import { toLegacy, toWorld } from './coordinates';

const floor = { source: '2d', grid: { columns: 17, rows: 8, visible: false } };

test('preserva percentuais em grade retangular, mesmo com grade oculta', () => {
  expect(toWorld(floor, { x: 50, y: 25 })).toEqual({ x: 8.5, y: 0, z: 2 });
  for (const x of [0, 0.1, 42.27, 100]) {
    for (const y of [0, 63.8, 100]) {
      const restored = toLegacy(floor, toWorld(floor, { x, y }));
      expect(restored.x).toBeCloseTo(x, 10);
      expect(restored.y).toBeCloseTo(y, 10);
    }
  }
});

test('elevação 3D é medida em relação ao spawn, inclusive abaixo do piso', () => {
  const map = { source: '3d', spawnY: 4.5 };
  const old = { x: -2, z: 8, elevation: -6 };
  const world = toWorld(map, old);
  expect(world).toEqual({ x: -2, y: -1.5, z: 8 });
  expect(toLegacy(map, world)).toEqual(old);
});

test('não achata altura, inventa grade ou corrige posição inválida em silêncio', () => {
  expect(() => toWorld(floor, { x: 101, y: 0 })).toThrow('outside-map');
  expect(() => toWorld({ source: '2d' }, { x: 1, y: 1 })).toThrow('invalid-grid');
  expect(() => toLegacy(floor, { x: 1, y: 2, z: 1 })).toThrow('outside-floor');
  expect(() => toWorld({ source: '3d' }, { x: 1, z: NaN })).toThrow('invalid-position');
  expect(() => toWorld({ source: '2.5d' }, {})).toThrow('unsupported-map');
});
