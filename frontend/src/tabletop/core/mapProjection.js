import { projectIso, unprojectIso } from './isometric.js';

export function project(view, point) {
  if (view.mode === 'iso') return projectIso(view, point);
  return { u: view.origin[0] + view.scale * point.x, v: view.origin[1] + view.scale * point.z };
}

export function onFloor(view, u, v) {
  if (view.mode === 'iso') return unprojectIso(view, u, v);
  return { x: (u - view.origin[0]) / view.scale, y: view.floor, z: (v - view.origin[1]) / view.scale };
}

export function frameMap({ min, max }, mode, size, floor, cut) {
  if (!['iso', 'top'].includes(mode) || ![1024, 2048, 4096].includes(size) ||
      ![...min, ...max, floor].every(Number.isFinite) || min.some((n, i) => n > max[i]) ||
      (cut != null && (!Number.isFinite(cut) || cut <= floor || cut <= min[1]))) {
    throw new Error('Confira a altura de corte e o piso.');
  }
  const unit = { mode, origin: [0, 0], scale: 1 };
  const points = [];
  for (const x of [min[0], max[0]]) for (const y of [min[1], Math.min(max[1], cut ?? Infinity)]) {
    for (const z of [min[2], max[2]]) points.push(project(unit, { x, y, z }));
  }
  const range = key => {
    const values = points.map(p => p[key]);
    return [Math.min(...values), Math.max(...values)];
  };
  const [left, right] = range('u'), [top, bottom] = range('v');
  const extent = Math.max(right - left, bottom - top);
  if (extent < 0.001) throw new Error('Área do mapa insuficiente.');
  const scale = size * 0.92 / extent;
  const width = Math.ceil((right - left) * scale + size * 0.08);
  const height = Math.ceil((bottom - top) * scale + size * 0.08);
  return { mode, width, height, scale, floor, cut, min, max,
    origin: [(width - (right + left) * scale) / 2, (height - (bottom + top) * scale) / 2] };
}

export function publicAssets(map) {
  return (map.assets || []).filter(item => {
    const visibility = map.exploration?.visibility?.[item.instanceId];
    return item.instanceId && !item.uvOnly && !item.hidden && item.audience == null &&
      !visibility?.hidden && visibility?.audience == null && item.asset && item.asset.kind !== 'annotation';
  });
}
