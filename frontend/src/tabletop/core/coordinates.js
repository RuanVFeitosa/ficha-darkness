// As unidades dos mapas planos são células da grade. Modelos usam o espaço
// mundial já normalizado pelo editor 3D e elevação relativa ao spawn.
function gridSize(grid) {
  const { columns, rows } = grid || {};
  if (![columns, rows].every(n => Number.isFinite(n) && n > 0)) {
    throw new RangeError('invalid-grid');
  }
  return [columns, rows];
}

function percent(n) {
  if (!Number.isFinite(n) || n < -1e-10 || n > 100 + 1e-10) throw new RangeError('outside-map');
  return Math.min(100, Math.max(0, n));
}

function point(x, y, z) {
  if (![x, y, z].every(Number.isFinite)) throw new RangeError('invalid-position');
  return { x, y, z };
}

export function toWorld(map, legacy) {
  if (map.source === '2d') {
    const [columns, rows] = gridSize(map.grid);
    return point(percent(legacy.x) / 100 * columns, 0, percent(legacy.y) / 100 * rows);
  }
  if (map.source !== '3d') throw new RangeError('unsupported-map');
  const base = map.spawnY ?? 0;
  const height = legacy.elevation ?? 0;
  if (![base, height].every(Number.isFinite)) throw new RangeError('invalid-elevation');
  return point(legacy.x, base + height, legacy.z);
}

export function toLegacy(map, position) {
  const { x, y, z } = point(position.x, position.y, position.z);
  if (map.source === '2d') {
    const [columns, rows] = gridSize(map.grid);
    if (y !== 0) throw new RangeError('outside-floor');
    return { x: percent(x / columns * 100), y: percent(z / rows * 100) };
  }
  if (map.source !== '3d') throw new RangeError('unsupported-map');
  const base = map.spawnY ?? 0;
  if (!Number.isFinite(base) || !Number.isFinite(y - base)) throw new RangeError('invalid-elevation');
  return { x, z, elevation: y - base };
}
