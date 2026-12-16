import { publicAssets } from './core/mapProjection';

const database = 'darkness-map-views-v1';
export const signal = database + ':changed';

export function viewSource(map, key) {
  if (!map) return null;
  const assets = publicAssets(map).map(item => {
    const asset = item.asset;
    return [item.instanceId, item.x, item.y, item.z, item.rotation, item.tilt, item.scale,
      asset.kind, asset.modelRole, asset.fileUrlPersistida || asset.fileUrl || asset.file,
      asset.dependenciesPersistidas || asset.dependencies];
  });
  return { key, version: JSON.stringify([1, map.id, map.atualizadoEm, map.spawnPoints?.tokens?.y, map.doorStates, assets]) };
}

async function access(source, mode, data) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source.version));
  const version = Array.from(new Uint8Array(digest)).join('.');
  const key = [source.key, mode];
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(database, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('views');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('views', data ? 'readwrite' : 'readonly');
      const store = tx.objectStore('views');
      const request = data ? store.put({ ...data, version }, key) : store.get(key);
      tx.onabort = () => reject(tx.error || new Error('Não foi possível acessar as vistas locais.'));
      tx.oncomplete = () => {
        const result = data || request.result;
        resolve(data || (result?.version === version && result.view?.mode === mode ? result : null));
      };
      db.close();
    };
  });
}

export const readView = (source, mode) => access(source, mode);
export async function saveView(source, preview) {
  await access(source, preview.view.mode, preview);
  window.dispatchEvent(new Event(signal));
  try { localStorage.setItem(signal, String(Date.now())); } catch { /* atualização ao recuperar foco */ }
}
