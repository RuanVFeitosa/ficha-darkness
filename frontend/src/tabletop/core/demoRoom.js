import { activeDestination, sceneCatalog } from './sceneCatalog';
import { projectLegacyCampaign } from './tokenMigration';
import { toLegacy } from './coordinates';
import { visibleToPlayer } from '../../utils/tabletopExploration';
import { initiativeOrder } from '../../utils/initiativeOrder';
import { nextCombatTurn } from '../../utils/combatTurn';

// Ensaio local isolado. O papel é fornecido pelo cenário de teste.
// Não usar como autenticação em um transporte de rede.
export function createDemoRoom(campaign, saved = null) {
  const { campaignId, maps, instances, issues } = projectLegacyCampaign(campaign);
  if (issues.length) throw new Error('migration-conflicts');
  let mapKey = saved?.mapKey ?? activeDestination(campaign, { master: true }).key;
  const byKey = new Map(maps.map(map => [map.key, map]));
  if (!byKey.has(mapKey)) throw new Error('no-active-map');
  const listeners = new Set();
  let revision = saved?.revision ?? 0;
  let generation = saved?.generation ?? 0;
  const moves = new Map(saved?.moves);
  const initiatives = { ...campaign.iniciativas, ...saved?.initiatives };
  const order = () => initiativeOrder({ ...campaign, iniciativas: initiatives });
  let entries = order();
  let turn = saved && 'turn' in saved ? saved.turn : campaign.turnoCombate ?? null;
  if (saved) {
    if (saved.campaignId !== campaignId || !Number.isSafeInteger(revision) ||
        !Number.isSafeInteger(generation) || generation < 0 || revision < generation) throw new Error('invalid-room');
    for (const [key, position] of moves) {
      const token = instances.find(item => item.key === key);
      if (!token) throw new Error('missing-token');
      toLegacy(byKey.get(token.mapKey), position);
      token.position = { ...position };
    }
  }
  const stamp = () => ({ campaignId, revision, generation });

  function client({ master = false, sheetId } = {}) {
    const allowed = new Set(sceneCatalog(campaign, { master, sheetId })
      .flatMap(scene => scene.entries.filter(entry => entry.kind === 'map' && !entry.issue).map(entry => entry.key)));
    const visible = token => allowed.has(mapKey) && token.mapKey === mapKey && !token.removed &&
      visibleToPlayer(token, sheetId, master);
    function read() {
      const active = allowed.has(mapKey) ? mapKey : null;
      const shown = instances.filter(visible);
      const sheets = new Set(shown.map(token => token.sheetId).filter(Boolean));
      const initiative = entries.filter(entry => master || (entry.tipo === 'jogador' && sheets.has(entry.chave)))
        .map(({ chave, nome, valor }) => ({ chave, nome, valor }));
      return {
        ...stamp(), mapKey: active,
        initiative,
        turn: turn && initiative.some(entry => entry.chave === turn.chave)
          ? { chave: turn.chave, rodada: turn.rodada, estado: turn.estado } : null,
        instances: shown.map(({ key, tokenId, sheetId, position, rotation, scale }) => ({
          key, tokenId, sheetId, position: position && { ...position }, rotation, scale,
        })),
      };
    }

    function send(command) {
      if (command.campaignId !== campaignId || command.generation !== generation ||
          command.revision !== revision || command.mapKey !== mapKey) throw new Error('stale-command');
      let moved;
      if (command.type === 'activate') {
        if (!master || !byKey.has(command.target)) throw new Error('not-allowed');
        mapKey = command.target;
        generation++;
      } else if (command.type === 'initiative') {
        if (!master) throw new Error('not-allowed');
        if (!entries.some(entry => entry.chave === command.target) ||
            !Number.isSafeInteger(command.value) || command.value < 0) throw new Error('invalid-initiative');
        initiatives[command.target] = command.value;
        entries = order();
      } else if (command.type === 'turn') {
        if (!master) throw new Error('not-allowed');
        const { action, target } = command;
        if (!turn && action !== 'start') throw new Error('no-turn');
        turn = action === 'finish' ? null : nextCombatTurn(turn, entries, action, target);
      } else if (command.type === 'move') {
        moved = instances.find(item => item.key === command.instanceKey && visible(item));
        if (!moved || (!master && (!sheetId || moved.sheetId !== sheetId))) throw new Error('not-allowed');
        const { x, y, z } = command.position;
        toLegacy(byKey.get(mapKey), { x, y, z });
        moved.position = { x, y, z };
        moves.set(moved.key, moved.position);
      } else throw new Error('unknown-command');
      revision++;
      const receipt = { ...stamp(), type: 'refresh' };
      for (const notify of listeners) notify(receipt, moved);
      return receipt;
    }

    function subscribe(receive) {
      const notify = (receipt, moved) => {
        if (moved && visible(moved)) {
          receive({ ...receipt, type: 'move', mapKey, instanceKey: moved.key, position: { ...moved.position } });
        } else receive({ ...receipt });
      };
      listeners.add(notify);
      return () => listeners.delete(notify);
    }
    return { read, send, subscribe };
  }
  return { client, checkpoint: () => ({
    ...stamp(), mapKey, moves: [...moves], initiatives: { ...initiatives },
    turn: turn && { ...turn, ordem: [...(turn.ordem || [])] },
  }) };
}
