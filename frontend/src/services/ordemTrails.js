import { powerCatalog } from './ordemPowerCatalog';
import { ordemId, progressionNex } from './ordemSheet';

import { horrorTrails, trailLevels } from './ordemHorrorPowers';
export { horrorTrails, trailLevels };

export function baseTrails(classe) {
  return powerCatalog.filter(entry => entry.category === classe && entry.nex === 10 && !entry.source)
    .map(entry => ({ name: entry.group, classe, source: 'Livro Base' }));
}

export function trailPowersFor(sheet) {
  const trail = sheet.trailDefinition;
  if (trail && trail.source !== 'Sobrevivendo ao Horror' && trail.classe === sheet.classe && trail.name === sheet.trilha) return trail.powers;
  return powerCatalog.filter(entry => entry.category === sheet.classe &&
    entry.group === sheet.trilha && trailLevels.includes(entry.nex));
}

export function chooseTrail(sheet, trail) {
  const selection = { trilha: trail?.name ?? '', trailDefinition: trail?.powers ? trail : null };
  return { ...selection, horrorProgress: null, abilities: grantPowers({ ...sheet, ...selection }) };
}

function grantPowers(sheet, after = 0) {
  const powers = trailPowersFor(sheet).filter(entry => entry.nex > after &&
    entry.nex <= progressionNex(sheet) && !sheet.abilities.some(power =>
      power.catalogId === entry.catalogId || power.name === entry.name));
  return [...sheet.abilities, ...powers.map(entry => ({ ...entry, id: ordemId() }))];
}

// Backfill legacy sheets once per milestone. A manually removed power stays removed.
export function syncHorrorTrail(sheet) {
  if (!horrorTrails[sheet.classe]?.includes(sheet.trilha)) return sheet;
  const reached = trailLevels.filter(level => level <= progressionNex(sheet)).pop() ?? 0;
  const previous = sheet.horrorProgress?.trail === sheet.trilha ? sheet.horrorProgress.nex : 0;
  if (previous >= reached) return sheet;
  return { ...sheet, abilities: grantPowers(sheet, previous), horrorProgress: { trail: sheet.trilha, nex: reached } };
}
