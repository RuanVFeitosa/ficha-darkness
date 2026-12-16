const illustratedElements = new Set(['sangue', 'conhecimento', 'morte', 'energia', 'medo']);

export function elementBackdrop(key) {
  const file = illustratedElements.has(key) ? `fundo-${key}.png` : `${key}.jpg`;
  return `url("/ordem-texturas/${file}")`;
}
