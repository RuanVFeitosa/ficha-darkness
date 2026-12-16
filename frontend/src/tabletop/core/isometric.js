// Projeção ortográfica da demo a partir da direção (1,1,1).
// scale é o deslocamento horizontal por unidade de X no plano da imagem.
export function projectIso(view, { x, y, z }) {
  const [ox, oy] = view.origin;
  return {
    u: ox + (x - z) * view.scale,
    v: oy + (x + z - 2 * y) * view.scale / Math.sqrt(3),
  };
}

export function unprojectIso(view, u, v, y = view.floor) {
  if (![u, v, y, view.scale].every(Number.isFinite) || view.scale <= 0) throw new RangeError('invalid-projection');
  const difference = (u - view.origin[0]) / view.scale;
  const sum = (v - view.origin[1]) * Math.sqrt(3) / view.scale + 2 * y;
  return { x: (sum + difference) / 2, y, z: (sum - difference) / 2 };
}
