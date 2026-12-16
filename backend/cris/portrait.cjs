const LIMIT = 6 * 1024 * 1024;

function allowedPortrait(src) {
  if (typeof src !== 'string' || src.length > 4096) return false;
  let url;
  try { url = new URL(src); } catch { return false; }
  if (url.username || url.password || url.hash) return false;
  if (url.origin === 'https://cdn.erpg.app') {
    return /^\/users\/[\w-]+\/character\/[\w.-]+$/i.test(url.pathname);
  }
  return url.origin === 'https://firebasestorage.googleapis.com' &&
    /^\/v0\/b\/cris-ordem-paranormal\.appspot\.com\/o\/images%2F[^/]+$/i.test(url.pathname);
}

function detectType(bytes) {
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpeg';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (/^GIF8[79]a/.test(bytes.toString('ascii', 0, 6))) return 'gif';
  if (bytes.toString('ascii', 4, 12) === 'ftypavif') return 'avif';
  return null;
}

async function fetchPortrait(src, request = fetch) {
  if (!allowedPortrait(src)) throw new Error('Origem de retrato inválida.');
  const response = await request(src, { redirect: 'error', signal: AbortSignal.timeout(9000) });
  if (!response.ok || Number(response.headers.get('content-length')) > LIMIT) {
    await response.body?.cancel();
    throw new Error('Imagem indisponível.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > LIMIT) throw new Error('Retrato acima de 6 MB.');
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  const type = detectType(bytes);
  if (!type) throw new Error('Formato de imagem inválido.');
  return 'data:image/' + type + ';base64,' + bytes.toString('base64');
}

module.exports = { fetchPortrait, allowedPortrait };
