import { readLocalCampaign, removeLocalCampaign } from './localCampaignStorage';
import { creatureRequest } from './masterAccounts';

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

function upload(masterId, { id, versao, atualizado_em, ...dados }, importar = false) {
  return creatureRequest(masterId, { method: 'POST', body: { id, versao, dados, importar } });
}

export async function loadCreatures(masterId) {
  const key = 'ordem:criaturas:v1:' + masterId;
  const legacy = await readLocalCampaign(key);
  if (legacy?.length) {
    // Repetir uma importação interrompida nunca substitui a versão da conta.
    for (const draft of legacy) await upload(masterId, draft, true);
  }
  const drafts = [];
  let cursor;
  do {
    const page = await creatureRequest(masterId, { cursor });
    drafts.push(...page.criaturas);
    cursor = page.cursor;
  } while (cursor);
  if (legacy?.length && legacy.every(item => drafts.some(draft => draft.id === item.id))) {
    await removeLocalCampaign(key);
  }
  drafts.sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em));
  return drafts.map(creatureFromDraft);
}

export async function saveCreature(masterId, draft) {
  const version = await upload(masterId, draft);
  return creatureFromDraft({ ...draft, ...version });
}

export function removeCreature(masterId, { id, versao }) {
  return creatureRequest(masterId, { method: 'DELETE', body: { id, versao } });
}
