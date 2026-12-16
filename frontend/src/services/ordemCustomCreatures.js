import { readLocalCampaign, writeLocalCampaign } from './localCampaignStorage';

export const attributes = ['AGI', 'FOR', 'INT', 'PRE', 'VIG'];

export function creatureFromDraft(draft) {
  const { perception, initiative, senses, defense, fortitude, reflexes, will, hp, hurt } = draft;
  const stats = [
    ['PRESENÇA PERTURBADORA', draft.presence],
    ['SENTIDOS', (perception || initiative || senses) &&
      ['PERCEPÇÃO', 'INICIATIVA', perception || '—', initiative || '—', senses].filter(Boolean).join('\n')],
    ['DEFESA', (defense || fortitude || reflexes || will) &&
      [`${defense || '—'} FORTITUDE`, 'REFLEXOS', 'VONTADE', fortitude || '—', reflexes || '—', will || '—'].join('\n')],
    ['PONTOS DE VIDA', hurt ? `${hp || '—'} | ${hurt} machucado` : hp],
    ['IMUNIDADES', draft.immunities],
    ['RESISTÊNCIAS', draft.resistances],
    ['VULNERABILIDADES', draft.weaknesses],
    ['PERÍCIAS', draft.skills],
    ['DESLOCAMENTO', draft.movement],
    ['DESCRIÇÃO', draft.description],
    ...draft.extras.map(item => [item.name, item.text]),
  ].filter(([, value]) => value);
  return {
    id: draft.id, draft, group: 'Criaturas', name: draft.name?.trim() || 'Nova criatura',
    element: draft.element, type: draft.type, size: draft.size, vd: draft.vd,
    stats, attributes: attributes.some(key => draft[key]) ? attributes.map(key => [key, draft[key] || '—']) : [],
    abilities: [
      ...draft.attacks.map(item => ({
        attack: true, type: item.type, name: item.name,
        text: [item.range, [item.test && 'TESTE ' + item.test, item.damage && 'DANO ' + item.damage].filter(Boolean).join(' | '), item.text].filter(Boolean).join('\n'),
      })),
      ...draft.actions.map(item => ({ ...item, attack: false })),
      ...(draft.enigma ? [{ name: 'Enigma de Medo', text: draft.enigma, attack: false }] : []),
    ],
  };
}

const key = masterId => 'ordem:criaturas:v1:' + masterId;

export async function loadCreatures(masterId) {
  const drafts = await readLocalCampaign(key(masterId)) ?? [];
  return drafts.map(creatureFromDraft);
}

export async function saveCreatures(masterId, id, draft) {
  const drafts = await readLocalCampaign(key(masterId)) ?? [];
  const next = drafts.filter(item => item.id !== id);
  if (draft) next.unshift({ ...draft, id });
  await writeLocalCampaign(key(masterId), next);
  return next.map(creatureFromDraft);
}
