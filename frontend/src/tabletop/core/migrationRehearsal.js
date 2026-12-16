import { projectLegacyCampaign } from './tokenMigration.js';

async function checksum(json) {
  const bytes = new TextEncoder().encode(json);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
}

function inventory(snapshot, projection) {
  const models = snapshot.mapas3D ?? snapshot.mapas_3d ?? [];
  return {
    campaignId: snapshot.id,
    scenes: snapshot.cenas.length,
    mapLinks: projection.maps.length,
    instances: projection.instances.length,
    conflicts: projection.issues.length,
    models: models.length,
    assets: models.reduce((n, model) => n + (model.assets?.length || 0), 0),
    doors: models.reduce((n, model) => n + Object.keys(model.doorStates || {}).length, 0),
    tokens: snapshot.tokens.length,
    positionKeys: snapshot.tokens.reduce((n, token) => n + Object.keys(token?.posicoes || {}).length, 0),
    members: snapshot.membros?.length ?? 0,
    encounters: snapshot.inimigos?.length ?? 0,
    initiatives: Object.keys(snapshot.iniciativas || {}).length,
    turnRevision: (snapshot.turnoCombate ?? snapshot.turno_combate)?.revision ?? null,
  };
}

// Recebe JSON já serializado para preservar a cópia exata do arquivo de entrada.
// Nenhum acesso ao banco, localStorage ou rede.
export async function rehearseMigration(json) {
  if (typeof json !== 'string') throw new Error('expected-json');
  const source = JSON.parse(json);
  const projection = projectLegacyCampaign(source);
  const backup = { json, sha256: await checksum(json) };
  const before = inventory(source, projection);
  const projectionHash = await checksum(JSON.stringify(projection));
  const restored = await restoreRehearsal(backup, source.id);
  const replay = projectLegacyCampaign(restored);
  const after = inventory(restored, replay);
  if (JSON.stringify(before) !== JSON.stringify(after) ||
      await checksum(JSON.stringify(replay)) !== projectionHash) throw new Error('inventory-mismatch');
  return { backup, before, after, projection, projectionHash };
}

export async function restoreRehearsal(backup, campaignId) {
  if (typeof backup?.json !== 'string' || await checksum(backup.json) !== backup.sha256) {
    throw new Error('invalid-backup');
  }
  const restored = JSON.parse(backup.json);
  if (restored.id !== campaignId) throw new Error('foreign-campaign');
  return restored;
}
