import { isProtocolSheet, protocolDefenses, freshProtocolSheet, protocolPool, resolveProtocolRoll } from '../data/protocoloDarkness';
import { ATTRIBUTES, RESOURCES, freshSheet, integrityMax, resolveRoll } from '../data/espiral';

export const ESPIRAL_ENCOUNTERS_KEY = 'espiral:encounters:v1';
export const ESPIRAL_ENCOUNTERS_CHANGED = 'espiral:encounters-changed';

export function espiralEncounterForTabletop(record) {
  const sheet = normalizeEspiralEncounter(record);
  return { ...sheet, id: `espiral:${sheet.id}`, nome: sheet.name, pasta: sheet.folder,
    fotoPerfil: sheet.profileImage, defesa: isProtocolSheet(sheet) ? protocolDefenses(sheet.attributes).base : sheet.attributes.sentido + 2,
    ...(isProtocolSheet(sheet) ? {esquiva:protocolDefenses(sheet.attributes).dodge,bloqueio:protocolDefenses(sheet.attributes).block} : {}),
    sanidade: { atual: sheet.sanity, max: 10 },
    integridade: { atual: sheet.integrity, max: integrityMax(sheet.attributes.pulso) },
  };
}
const bounded = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(Number(value)) ? Number(value) : min));

export function createEspiralEncounter(type, id) {
  return { ...freshSheet(), id, sistema: 'espiral', tipo: type === 'npc' ? 'npc' : 'inimigo', name: type === 'npc' ? 'Novo NPC' : 'Novo inimigo', folder: '', phase: 'play' };
}
export function createDarknessEncounter(type, id) {
  return { ...createEspiralEncounter(type, id), ...freshProtocolSheet(), id, tipo: type === 'npc' ? 'npc' : 'inimigo', name: type === 'npc' ? 'Novo NPC' : 'Novo inimigo', folder: '', phase: 'play' };
}

export function normalizeEspiralEncounter(record) {
  const base = createEspiralEncounter(record.tipo, record.id);
  const attributes = Object.fromEntries(Object.keys(ATTRIBUTES).map(key => [key, Math.round(bounded(record.attributes?.[key] ?? base.attributes[key], 1, 5))]));
  return {
    ...base, ...record, version: 1, sistema: 'espiral', tipo: record.tipo === 'npc' ? 'npc' : 'inimigo',
    name: String(record.name || base.name).trim() || base.name, folder: String(record.folder || '').trim(), attributes,
    resources: Object.fromEntries(RESOURCES.map(name => [name, Math.round(bounded(record.resources?.[name] || 0, 0, 4))])),
    integrity: bounded(record.integrity ?? base.integrity, 0, integrityMax(attributes.pulso)),
    sanity: bounded(record.sanity ?? 10, 0, 10), hope: bounded(record.hope ?? 10, 0, 10), pressure: Math.round(bounded(record.pressure || 0, 0, 20)), failures: Math.round(bounded(record.failures || 0, 0, 3)),
    weapons: Array.isArray(record.weapons) ? record.weapons : base.weapons,
    protections: Array.isArray(record.protections) ? record.protections : [],
    injuries: Array.isArray(record.injuries) ? record.injuries : [],
    inventoryItems: Array.isArray(record.inventoryItems) ? record.inventoryItems : [],
  };
}

export function readEspiralEncounters(storage, storageKey = ESPIRAL_ENCOUNTERS_KEY) {
  const raw = storage.getItem(storageKey);
  if (!raw) return [];
  const data = JSON.parse(raw);
  if (data.version !== 1 || !Array.isArray(data.records) || data.records.some(record => !record?.id || record.version !== 1 || record.sistema !== 'espiral')) {
    throw new Error('O arquivo de encontros ESPIRAL é inválido. Os dados foram preservados.');
  }
  return data.records.map(normalizeEspiralEncounter);
}


export function writeEspiralEncounter(
  storage,
  record,
  storageKey = ESPIRAL_ENCOUNTERS_KEY
) {
  const records = readEspiralEncounters(
    storage,
    storageKey
  );

  const normalized = normalizeEspiralEncounter(record);

  const exists = records.some(
    item => item.id === record.id
  );

  const next = exists
    ? records.map(item =>
        item.id === record.id ? normalized : item
      )
    : [...records, normalized];

  const serialized = JSON.stringify({
    version: 1,
    records: next
  });

  try {
    storage.setItem(storageKey, serialized);
  } catch (error) {
    console.error(
      "[Darkness] Falha ao salvar encontros:",
      error
    );

    console.error("[Darkness] Diagnóstico:", {
      errorName: error.name,
      storageKey,
      encounters: next.length,
      totalKB: (
        new Blob([serialized]).size / 1024
      ).toFixed(2),
    });

    throw error;
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new Event(ESPIRAL_ENCOUNTERS_CHANGED)
    );
  }

  return next;
}


export function rollEspiralEncounter(sheet, attribute, resource, difficulty, die) {
  const normalized = normalizeEspiralEncounter(sheet);
  const sides = normalized.attributes[attribute] * 2 + 2;
  const count = 1 + normalized.resources[resource];
  const pressure = normalized.pressure + (resource === 'Controle Mental' && normalized.sanity === 0 ? 1 : 0);
  if (isProtocolSheet(normalized)) {
    const pool = protocolPool({ count, pressure });
    return { ...resolveProtocolRoll(Array.from({ length: pool.count }, () => die(sides)), Array.from({ length: pool.pressure }, () => die(6)), sides, Math.round(bounded(difficulty, 1, 5))), label: `${ATTRIBUTES[attribute].name} + ${resource}`, sides };
  }
  return { ...resolveRoll(Array.from({ length: count }, () => die(sides)), Array.from({ length: pressure }, () => die(6)), sides, bounded(difficulty, 1, 30)), label: `${ATTRIBUTES[attribute].name} + ${resource}`, sides };
}
