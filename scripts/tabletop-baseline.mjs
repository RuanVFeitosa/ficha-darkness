// Leitura local. Não imprime nomes de fichas, URLs ou conteúdo dos documentos.
import { readdir, readFile, stat, open } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
async function files(folder, extension) {
  const path = resolve(root, folder);
  const entries = await readdir(path, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return entries.filter(entry => entry.isFile() && entry.name.endsWith(extension))
    .map(entry => resolve(path, entry.name));
}

async function jsonStats(folder) {
  const paths = await files(folder, '.json');
  const stats = { files: paths.length, bytes: 0, largestBytes: 0, withImages: 0, imageDataUrlBytes: 0 };
  for (const path of paths) {
    const body = await readFile(path);
    stats.bytes += body.length;
    stats.largestBytes = Math.max(stats.largestBytes, body.length);
    const source = body.toString('utf8');
    if (source.includes('data:image')) stats.withImages++;
    for (const [url] of source.matchAll(/data:image\/[^";,]+;base64,[A-Za-z0-9+/=]+/gi)) {
      stats.imageDataUrlBytes += Buffer.byteLength(url);
    }
  }
  return stats;
}

async function modelStats(path) {
  const { size } = await stat(path);
  const handle = await open(path, 'r');
  try {
    const header = Buffer.alloc(20);
    await handle.read(header, 0, 20, 0);
    const length = header.readUInt32LE(12);
    if (header.toString('ascii', 0, 4) !== 'glTF' || header.readUInt32LE(4) !== 2 ||
        header.toString('ascii', 16, 20) !== 'JSON' || length > size - 20) {
      throw new Error('Cabeçalho GLB 2 inválido');
    }
    const chunk = Buffer.alloc(length);
    await handle.read(chunk, 0, length, 20);
    const model = JSON.parse(chunk.toString('utf8'));
    let triangles = 0;
    for (const mesh of model.meshes ?? []) {
      for (const primitive of mesh.primitives) {
        const count = model.accessors[primitive.indices ?? primitive.attributes.POSITION].count;
        const mode = primitive.mode ?? 4;
        if (mode === 4) triangles += Math.floor(count / 3);
        if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
      }
    }
    return { bytes: size, triangles, textures: model.textures?.length ?? 0 };
  } finally {
    await handle.close();
  }
}

const avatars = await files('frontend/public/tabletop/characters', '.glb');
console.log(JSON.stringify({
  local: await jsonStats('backend/data'),
  catalog: await jsonStats('frontend/src/data'),
  avatars: await Promise.all(avatars.sort().map(modelStats)),
}, null, 2));
