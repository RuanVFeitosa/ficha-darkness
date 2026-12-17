import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import { listenLocalCampaign, readLocalCampaign, removeLocalCampaign, writeLocalCampaign } from './localCampaignStorage';

export const STORAGE_KEY = 'ordem:fichas:v1';
const prefix = 'lz16:';
let cached;
let pending;
let loadError;

function validate(value) {
  if (!Array.isArray(value)) throw new Error('Arquivo local de agentes inválido. As fichas existentes foram preservadas.');
  return value;
}

// The sheet editor needs a synchronous snapshot, including when opened directly by URL.
export async function loadOrdemStorage() {
  if (typeof indexedDB === 'undefined' || pending) return;
  try {
    if (localStorage.getItem(STORAGE_KEY) != null) return;
    const saved = await readLocalCampaign(STORAGE_KEY);
    if (!pending && saved != null) cached = validate(saved);
    loadError = null;
  } catch (error) { loadError = error; }
}

export function watchOrdemStorage() {
  return listenLocalCampaign(STORAGE_KEY, async () => {
    await loadOrdemStorage();
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  });
}

export function readOrdemSheets() {
  if (cached) return cached;
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored == null) {
    if (loadError) throw new Error('Não foi possível acessar os agentes no IndexedDB.');
    return [];
  }
  const json = stored.startsWith(prefix) ? decompressFromUTF16(stored.slice(prefix.length)) : stored;
  return validate(JSON.parse(json));
}

function saveDatabase(sheets) {
  const commit = () => writeLocalCampaign(STORAGE_KEY, sheets);
  const task = (pending ? pending.then(commit, commit) : commit()).then(() => {
    cached = sheets;
    loadError = null;
  }).finally(() => { if (pending === task) pending = null; });
  pending = task;
  return task;
}

export async function deleteOrdemSheet(id, codigo) {
  while (pending) await pending;
  const sheets = readOrdemSheets();
  const target = sheets.find(sheet => sheet.id === id && sheet.jogadorOrigem === codigo);
  if (!id || !codigo || !target) throw new Error('Agente não encontrado neste perfil.');
  const remaining = sheets.filter(sheet => sheet !== target);
  await writeOrdemSheets(remaining);
  if (remaining.some(sheet => sheet.id === id)) return true;
  try {
    await removeLocalCampaign(`ordem:retrato:${id}`);
    return true;
  } catch {
    // The sheet is already gone. Report portrait cleanup separately.
    return false;
  }
}

export function writeOrdemSheets(sheets) {
  if (cached || pending) return saveDatabase(sheets);
  if (loadError && localStorage.getItem(STORAGE_KEY) == null) throw loadError;
  const json = JSON.stringify(sheets);
  try {
    localStorage.setItem(STORAGE_KEY, json);
  } catch (error) {
    if (!['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'].includes(error.name)) throw error;
    try {
      localStorage.setItem(STORAGE_KEY, prefix + compressToUTF16(json));
    } catch (second) {
      if (typeof indexedDB === 'undefined') throw second;
      // writeLocalCampaign removes the old snapshot only after the transaction commits.
      return saveDatabase(sheets);
    }
  }
}
