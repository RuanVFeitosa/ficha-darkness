import { cenaVisivelParaJogador } from '../../utils/sceneVisibility.js';
import { isSpecialSceneAvailable } from '../../utils/tabletopScene.js';
import { normalizarMidiasCena } from './legacyScene.js';

const list = value => Array.isArray(value) ? value : [];
const hasId = value => typeof value === 'string' && value.trim().length > 0;

function countIds(items) {
  const counts = new Map();
  for (const item of items) counts.set(item?.id, (counts.get(item?.id) || 0) + 1);
  return counts;
}

function destinations(campaignId, scene, models) {
  const entries = [];
  function append(kind, media) {
    const ids = countIds(media);
    for (const item of media) {
      const id = item?.id;
      const model = kind === 'map' && (item?.origem === 'tabletop3d' || Boolean(item?.mapa3dId));
      let issue = null;
      if (!hasId(id)) issue = 'missing-id';
      else if (ids.get(id) > 1) issue = 'duplicate-id';
      else if (model && (!hasId(item.mapa3dId) || !models.has(item.mapa3dId))) issue = 'missing-model';
      else if (model && models.get(item.mapa3dId) !== 1) issue = 'duplicate-model';
      else if (!model && kind !== 'special' && !item.url && !item.animation) issue = 'missing-media';
      const entry = {
        key: issue ? null : JSON.stringify([campaignId, scene.id, kind, id]),
        kind, mediaId: id, name: item?.nome || scene.nome,
        source: kind === 'map' ? (model ? '3d' : '2d') : kind,
        issue,
      };
      if (model) entry.modelId = item.mapa3dId;
      if (entry.source === '2d') {
        if (item.tabletopGrid?.diamond) entry.isometric = true;
        entry.grid = {
          columns: Number(item?.larguraGrade || scene.largura_grade || scene.larguraGrade || 12),
          rows: Number(item?.alturaGrade || scene.altura_grade || scene.alturaGrade || 8),
          visible: item?.exibirGrade !== false,
        };
      }
      entries.push(entry);
    }
  }
  append('image', scene.imagensCena);
  append('map', scene.mapasBatalha);
  if (isSpecialSceneAvailable({ cenaEspecial: scene.cenaEspecial })) append('special', [{ id: 'special' }]);
  return entries;
}

// O chamador fornece um snapshot já autorizado. Não copiar mídias, fichas ou
// geometria para o catálogo, nem inferir autorização pelo papel da URL.
export function sceneCatalog(campaign, { master = false, sheetId } = {}) {
  if (!hasId(campaign?.id)) return [];
  const models = countIds(list(campaign.mapas3D ?? campaign.mapas_3d));
  const scenes = list(campaign.cenas);
  const ids = countIds(scenes);
  return scenes.filter(scene => scene && (master || cenaVisivelParaJogador(scene, sheetId)))
    .map(raw => {
      const scene = normalizarMidiasCena(raw);
      const issue = !hasId(scene.id) ? 'missing-id' : ids.get(scene.id) > 1 ? 'duplicate-id' : null;
      return {
        id: scene.id, name: scene.nome, folder: scene.pasta, issue,
        entries: issue ? [] : destinations(campaign.id, scene, models),
      };
    });
}

export function activeDestination(campaign, viewer) {
  const id = campaign.cenaAtiva?.id ?? campaign.cenaAtivaId ?? campaign.cena_ativa_id;
  const scene = sceneCatalog(campaign, viewer).find(item => item.id === id);
  if (!scene || scene.issue) return { issue: scene?.issue || 'unavailable-scene' };
  const mode = campaign.modo;
  const mediaId = Object.prototype.hasOwnProperty.call(campaign, 'midiaAtivaId')
    ? campaign.midiaAtivaId : campaign.midia_ativa_id;
  if (mode === 'especial') {
    const special = scene.entries.find(entry => entry.kind === 'special');
    return special ? { ...special, presentationId: mediaId } : { issue: 'unavailable-special' };
  }
  const entries = scene.entries.filter(entry => entry.kind !== 'special');
  if (mediaId != null) {
    // CriadorMapa3D também publica um vínculo de mapa com modo "cena".
    const matches = entries.filter(entry => entry.mediaId === mediaId);
    if (matches.length > 1) return { issue: 'ambiguous-media' };
    return matches[0] || { issue: 'unavailable-media' };
  }
  const preferred = mode === 'mapa' ? 'map' : 'image';
  return entries.find(entry => entry.kind === preferred) || entries[0] || { issue: 'empty-scene' };
}
