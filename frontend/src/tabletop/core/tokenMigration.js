import { sceneCatalog } from './sceneCatalog.js';
import { toWorld, toLegacy } from './coordinates.js';

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const validId = id => typeof id === 'string' && id.trim().length > 0;
const GLOBAL = '__estado:global';

// Não dividir as chaves antigas por ":" — esse caractere também ocorre nos IDs.
function indexMaps(campaign, issues) {
  const models = new Map((campaign.mapas3D ?? campaign.mapas_3d ?? []).map(model => [model.id, model]));
  const index = new Map();
  const add = (key, map) => {
    if (!index.has(key)) index.set(key, new Set());
    index.get(key).add(map);
  };
  const maps = [];
  for (const scene of sceneCatalog(campaign, { master: true })) {
    if (scene.issue) issues.push({ sceneId: scene.id, code: scene.issue });
    const mediaIds = new Set();
    for (const entry of scene.entries) {
      if (entry.issue) {
        issues.push({ sceneId: scene.id, mediaId: entry.mediaId, code: entry.issue });
        continue;
      }
      if (entry.kind === 'special') continue;
      if (mediaIds.has(entry.mediaId)) {
        issues.push({ sceneId: scene.id, mediaId: entry.mediaId, code: 'ambiguous-media' });
        continue;
      }
      mediaIds.add(entry.mediaId);
      if (entry.kind !== 'map') continue;
      const map = { ...entry, sceneId: scene.id };
      maps.push(map);
      if (entry.source === '3d') {
        map.spawnY = models.get(entry.modelId)?.spawnPoints?.tokens?.y ?? 0;
        if (!Number.isFinite(map.spawnY)) issues.push({ sceneId: scene.id, code: 'invalid-elevation' });
        add('__estado:tabletop3d:' + entry.modelId, map);
      } else {
        if (![map.grid.columns, map.grid.rows].every(n => Number.isFinite(n) && n > 0)) {
          issues.push({ sceneId: scene.id, code: 'invalid-grid' });
        }
        for (const id of [entry.mediaId, 'mapa-principal']) {
          add(scene.id + ':' + id, map);
          add('__estado:' + scene.id + ':' + id, map);
        }
        add('mapa-principal', map);
        add('__estado:mapa-principal', map);
      }
    }
  }
  return { maps, index, planes: maps.filter(map => map.source === '2d') };
}

function resolveMap(index, key, state, campaignId) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('invalid-state');
  if (state.campaignId != null && state.campaignId !== campaignId) throw new Error('foreign-campaign');
  const options = index.get(key);
  if (!options) throw new Error('unknown-key');
  const matches = [...options].filter(map =>
    (state.sceneId == null || state.sceneId === map.sceneId) &&
    (state.mapId == null || state.mapId === (map.modelId ?? map.mediaId))
  );
  if (!matches.length) throw new Error('scope-mismatch');
  if (matches.length !== 1) throw new Error('ambiguous-key');
  return matches[0];
}

function projectPosition(map, state) {
  if (!['x', 'y', 'z'].some(key => own(state, key))) return null;
  const world = toWorld(map, state);
  const restored = toLegacy(map, world);
  for (const [key, value] of Object.entries(restored)) {
    if (Math.abs(value - (state[key] ?? 0)) > 1e-8) throw new Error('lossy-position');
  }
  return world;
}

function projectToken(campaignId, token, planes, index, issues) {
  const positions = token.posicoes ?? {};
  const groups = new Map();
  let unresolved = false;
  const report = (code, key) => issues.push({ code, tokenId: token.id, key });
  if (typeof positions !== 'object' || Array.isArray(positions) ||
      (own(positions, GLOBAL) && (!positions[GLOBAL] || typeof positions[GLOBAL] !== 'object' || Array.isArray(positions[GLOBAL])))) {
    report('invalid-state', null);
    return [];
  }
  for (const [key, state] of Object.entries(positions)) {
    if (key === GLOBAL) continue;
    try {
      const map = resolveMap(index, key, state, campaignId);
      if (!groups.has(map)) groups.set(map, {});
      const group = groups.get(map);
      const role = map.source === '2d' && (key === 'mapa-principal' || key.startsWith(map.sceneId + ':'))
        ? 'position' : 'state';
      if (group[role]) {
        group.conflict = true;
        report('duplicate-position', key);
      } else group[role] = key;
    } catch (error) {
      unresolved = true;
      report(error.message, key);
    }
  }
  // x/y globais podem ser apenas a última posição gravada em qualquer mapa.
  const hasXY = own(token, 'x') || own(token, 'y');
  if (hasXY && !unresolved && ![...groups.values()].some(group => group.position)) {
    if (planes.length === 1) {
      groups.set(planes[0], { ...groups.get(planes[0]), root: true });
    } else if (planes.length > 1) report('ambiguous-root', null);
  }
  const instances = [];
  for (const [map, group] of groups) {
    if (group.conflict) continue;
    const placement = group.root ? token : group.position ? positions[group.position] : null;
    const state = group.state ? positions[group.state] : {};
    const global = positions[GLOBAL] || {};
    try {
      const position = projectPosition(map, placement ?? state);
      instances.push({
        key: JSON.stringify([map.key, token.id]),
        mapKey: map.key,
        tokenId: token.id,
        sheetId: token.ficha_id ?? null,
        position,
        rotation: state.rotacao ?? null,
        scale: state.scale ?? state.tamanho ?? null,
        hidden: Boolean(global.oculto || state.oculto || state.hidden || token.oculto),
        removed: Boolean(global.removido || state.removido || state.removed || token.removido),
        audience: Array.isArray(state.audience) ? [...state.audience] : state.audience == null ? null : [],
        legacy: group,
      });
    } catch (error) {
      report(error.message, group.position ?? group.state ?? null);
    }
  }
  return instances;
}

// Projeção administrativa, somente para ensaio em snapshot JSON completo.
// O relatório não é um payload autorizado para envio aos jogadores.
export function projectLegacyCampaign(campaign) {
  if (!validId(campaign?.id) || !Array.isArray(campaign.cenas) || !Array.isArray(campaign.tokens)) {
    throw new Error('invalid-campaign');
  }
  const issues = [];
  const { maps, planes, index } = indexMaps(campaign, issues);
  const ids = new Map();
  for (const token of campaign.tokens) ids.set(token?.id, (ids.get(token?.id) || 0) + 1);
  const instances = [];
  for (const token of campaign.tokens) {
    if (!validId(token?.id) || ids.get(token.id) !== 1) {
      issues.push({ code: 'invalid-token-id', tokenId: token?.id });
    } else if (token.campanha_id != null && token.campanha_id !== campaign.id) {
      issues.push({ code: 'foreign-campaign', tokenId: token.id });
    } else {
      instances.push(...projectToken(campaign.id, token, planes, index, issues));
    }
  }
  return { version: 1, campaignId: campaign.id, maps, instances, issues };
}
