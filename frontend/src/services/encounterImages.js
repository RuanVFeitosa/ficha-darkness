// Arquivos originais da biblioteca local. Não participam da limpeza do cache.
export const ESPIRAL_ENCOUNTERS_KEY = 'espiral:encounters:v1';
const STORE = 'images';
const PREFIX = 'encounter-image:v1:';
const MAX_BYTES = 2 * 1024 * 1024;
const fields = ['profileImage', 'tabletopTokenImage'];
const reads = new Map();

export const isEncounterImage = value => typeof value === 'string' && value.startsWith(PREFIX);

function imageError(name) {
  const error = new Error('Não foi possível acessar a imagem local. Selecione o arquivo novamente.');
  error.name = name;
  return error;
}

function openDatabase() {
  if (typeof indexedDB === 'undefined') throw imageError('ImageStorageUnavailable');
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('darkness-encounter-images', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function access(scope, ref, blob) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, blob ? 'readwrite' : 'readonly');
      const store = tx.objectStore(STORE);
      const key = [scope, ref];
      const request = blob ? store.getKey(key) : store.get(key);
      request.onsuccess = () => {
        if (blob && request.result === undefined) {
          try { store.add(blob, key); }
          catch (error) { tx.abort(); reject(error); }
        }
      };
      tx.onabort = () => reject(tx.error || imageError('ImageStorageUnavailable'));
      tx.oncomplete = () => resolve(request.result);
    });
  } finally {
    db.close();
  }
}

export function readEncounterImage(ref, scope = ESPIRAL_ENCOUNTERS_KEY) {
  const key = JSON.stringify([scope, ref]);
  if (!reads.has(key)) {
    const pending = access(scope, ref).then(blob => {
      if (!blob?.size) throw imageError('MissingEncounterImage');
      return blob;
    }).finally(() => reads.delete(key));
    reads.set(key, pending);
  }
  return reads.get(key);
}

async function storeImage(source, scope) {
  const header = /^data:image\/(png|jpeg|webp|gif|avif);base64,/i.exec(source);
  if (!header || source.length > Math.ceil(MAX_BYTES / 3) * 4 + header[0].length) {
    throw imageError('InvalidEncounterImage');
  }
  let bytes;
  try {
    bytes = Uint8Array.from(atob(source.slice(header[0].length)), char => char.charCodeAt(0));
  } catch {
    throw imageError('InvalidEncounterImage');
  }
  const type = header[1].toLowerCase();
  const signature = String.fromCharCode(...bytes.subarray(0, 16));
  const valid = {
    png: signature.startsWith('\x89PNG\r\n\x1a\n'),
    jpeg: signature.startsWith('\xff\xd8\xff'),
    gif: /^GIF8[79]a/.test(signature),
    webp: signature.startsWith('RIFF') && signature.slice(8, 12) === 'WEBP',
    avif: /^ftypavi[fs]/.test(signature.slice(4)),
  };
  if (!valid[type] || bytes.length > MAX_BYTES) throw imageError('InvalidEncounterImage');
  if (typeof crypto === 'undefined' || !crypto.subtle) throw imageError('ImageStorageUnavailable');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  const ref = PREFIX + type + ':' + hash;
  const blob = new Blob([bytes], { type: 'image/' + type });
  await access(scope, ref, blob);
  return ref;
}

// Mantém dados legados intocados até que o usuário substitua a imagem.
export function changedImages(record, previous) {
  return fields.filter(key => record[key] !== previous?.[key] && /^\s*(data|blob):/i.test(record[key]));
}

export async function prepareEncounterImages(record, previous, scope = ESPIRAL_ENCOUNTERS_KEY) {
  const next = { ...record };
  const prepared = new Map();
  for (const key of changedImages(record, previous)) {
    const source = record[key];
    if (!prepared.has(source)) prepared.set(source, await storeImage(source, scope));
    next[key] = prepared.get(source);
  }
  return next;
}

// Apenas no vínculo explícito com a mesa. O contrato legado da campanha ainda
// requer imagens portáteis e não pode receber URLs blob: ou IDs deste dispositivo.
export async function portableEncounter(record, scope = ESPIRAL_ENCOUNTERS_KEY) {
  const result = { ...record };
  const resolved = new Map();
  for (const key of [...fields, 'fotoPerfil']) {
    const ref = record[key];
    if (!isEncounterImage(ref)) continue;
    if (!resolved.has(ref)) {
      const blob = await readEncounterImage(ref, scope);
      const source = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(imageError('MissingEncounterImage'));
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
      resolved.set(ref, source);
    }
    result[key] = resolved.get(ref);
  }
  return result;
}
