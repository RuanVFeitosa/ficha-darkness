export const darknessTabletopEnabled = process.env.NODE_ENV !== 'production' &&
  typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);

export function playerTabletopUrl(params, unified) {
  const target = new URLSearchParams(params);
  if (darknessTabletopEnabled && unified) {
    target.set('papel', 'jogador');
    target.set('tabletop', 'darkness');
    target.delete('tabletop3d');
  }
  return '/?' + target.toString();
}

export function preferredView() {
  try {
    const saved = sessionStorage.getItem('darkness:view');
    if (['top', 'iso'].includes(saved)) return saved;
  } catch { /* preferência apenas em memória */ }
  return 'model';
}

export function rememberView(mode) {
  try { sessionStorage.setItem('darkness:view', mode); } catch { /* preferência apenas em memória */ }
}
