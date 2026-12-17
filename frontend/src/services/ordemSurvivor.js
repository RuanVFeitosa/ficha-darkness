import { powerCatalog } from './ordemPowerCatalog';
import { isSurvivor, normalizeOrdem, ordemId, survivorStage } from './ordemSheet';

const powers = powerCatalog.filter(entry => entry.category === 'Sobrevivente');
export const survivorTrails = powers.filter(entry => entry.stage === 2).map(entry => entry.group);
export const survivorTrail = sheet => survivorTrails.find(name =>
  normalizeOrdem(name) === normalizeOrdem(sheet.trilha || '').trim());
export const survivorPowers = trail => powers.filter(entry => entry.group === 'Classe' || entry.group === trail)
  .sort((a, b) => a.stage - b.stage);

export function syncSurvivor(sheet) {
  if (!isSurvivor(sheet)) return sheet;
  const stage = survivorStage(sheet);
  const trail = survivorTrail(sheet);
  const eligible = survivorPowers(trail).filter(entry => entry.stage <= stage);
  const abilities = sheet.abilities.filter(entry => !entry.survivorGrant ||
    eligible.some(power => power.catalogId === entry.catalogId));
  let changed = abilities.length !== sheet.abilities.length;
  for (const entry of eligible) {
    if (abilities.some(power => power.catalogId === entry.catalogId ||
      normalizeOrdem(power.name) === normalizeOrdem(entry.name))) continue;
    const choice = sheet.survivorChoices?.[entry.stage];
    const detail = choice ? entry.detail + ' · ' + choice : entry.detail;
    abilities.push({ ...entry, detail, id: ordemId(), survivorGrant: true });
    changed = true;
  }
  return changed ? { ...sheet, abilities } : sheet;
}

export function survivorGains(stage, trail, attribute) {
  const bonus = trail === 'Durão' ? ({ 2: 4, 3: 2 }[stage] ?? 0) : 0;
  return { pv: 2 + bonus + Number(attribute === 'VIG'), san: 2, pe: 1 + Number(attribute === 'PRE') };
}

export function advanceSurvivor(sheet, trail, { attribute, trained, ritual, expert }) {
  const next = survivorStage(sheet) + 1;
  if (next > 5 || !survivorTrails.includes(trail)) return {};
  const gains = survivorGains(next, trail, attribute);
  // PD é ajustado pela ficha ao mudar o estágio ou a Presença.
  const resources = { ...sheet.resources };
  for (const [key, gain] of Object.entries(gains)) {
    const value = resources[key];
    resources[key] = { ...value, max: value.max + gain, current: value.current + gain };
  }
  const changes = { survivorStage: next, trilha: trail, trailDefinition: null, limitePe: 1, resources };
  if (attribute) changes.attributes = { ...sheet.attributes, [attribute]: sheet.attributes[attribute] + 1 };
  if (trained) changes.skills = { ...sheet.skills, [trained]: { ...sheet.skills[trained], rank: 5 } };
  if (ritual) changes.rituals = [...sheet.rituals, ritual];
  const choice = [attribute, ritual, trained && (sheet.skills[trained]?.name || trained), expert].filter(Boolean).join(' · ');
  if (choice) changes.survivorChoices = { ...sheet.survivorChoices, [next]: choice };
  return changes;
}
