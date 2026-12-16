const { randomUUID } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs/promises');

const route = '/api/mestres/criaturas';
const pageSize = 4;
const idPattern = /^custom-[a-zA-Z0-9_-]{1,100}$/;
const versionPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const collections = ['actions', 'attacks', 'extras'];
const query = params => '?' + new URLSearchParams(params);

function validImage(value) {
  if (value == null || value === '') return true;
  if (typeof value !== 'string' || value.length > 11200000) return false;
  const prefix = value.match(/^data:image\/(?:png|jpeg|webp|avif);base64,/);
  if (!prefix) return false;
  const data = value.slice(prefix[0].length);
  return data.length > 0 && data.length % 4 === 0 && !/[^a-zA-Z0-9+/=]/.test(data)
    && Buffer.byteLength(data, 'base64') <= 8 * 1024 * 1024;
}

function validDraft(draft) {
  if (!draft || typeof draft.name !== 'string' || !draft.name.trim() ||
    !['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo'].includes(draft.element)) return false;
  const { art, banner, ...fields } = draft;
  if (!validImage(art) || !validImage(banner) || JSON.stringify(fields).length > 512000) return false;
  return Object.entries(fields).every(([key, value]) =>
    collections.includes(key) || (key === 'scene' ? typeof value === 'boolean' : typeof value === 'string'))
    && collections.every(key => Array.isArray(draft[key]) && draft[key].every(item =>
      item && typeof item.name === 'string' && typeof item.text === 'string' &&
      Object.values(item).every(value => typeof value === 'string')));
}

function supabaseStore(remote) {
  return {
    list(master, cursor) {
      return remote(query({ mestre_id: 'eq.' + master, select: 'id,dados,versao,atualizado_em',
        order: 'id.asc', limit: pageSize, ...(cursor && { id: 'gt.' + cursor }) }));
    },
    async change(master, id, version, row) {
      const insert = !version;
      const filters = insert ? { on_conflict: 'mestre_id,id' }
        : { mestre_id: 'eq.' + master, id: 'eq.' + id, versao: 'eq.' + version };
      const result = await remote(query({ ...filters, select: 'id' }), {
        method: insert ? 'POST' : row ? 'PATCH' : 'DELETE',
        headers: { Prefer: (insert ? 'resolution=ignore-duplicates,' : '') + 'return=representation' },
        ...(row && { body: JSON.stringify(insert ? { mestre_id: master, id, ...row } : row) }),
      });
      return result.length === 1;
    },
  };
}

// Servidor de desenvolvimento sem credenciais do Supabase.
function localStore(directory) {
  async function access(task) {
    const { DatabaseSync } = require('node:sqlite');
    await fs.mkdir(directory, { recursive: true });
    const db = new DatabaseSync(path.join(directory, 'ordem-criaturas.sqlite'));
    try {
      db.exec('CREATE TABLE IF NOT EXISTS criaturas (mestre TEXT, id TEXT, dados TEXT, versao TEXT, atualizado_em TEXT, PRIMARY KEY(mestre,id))');
      return task(db);
    } finally {
      db.close();
    }
  }
  return {
    list(master, cursor) {
      return access(db => db.prepare('SELECT id, dados, versao, atualizado_em FROM criaturas WHERE mestre=? AND id>? ORDER BY id LIMIT ?')
        .all(master, cursor, pageSize).map(row => ({ ...row, dados: JSON.parse(row.dados) })));
    },
    change(master, id, version, row) {
      return access(db => {
        if (!row) return db.prepare('DELETE FROM criaturas WHERE mestre=? AND id=? AND versao=?').run(master, id, version).changes === 1;
        const values = [JSON.stringify(row.dados), row.versao, row.atualizado_em];
        if (!version) return db.prepare('INSERT OR IGNORE INTO criaturas VALUES (?,?,?,?,?)').run(master, id, ...values).changes === 1;
        return db.prepare('UPDATE criaturas SET dados=?, versao=?, atualizado_em=? WHERE mestre=? AND id=? AND versao=?')
          .run(...values, master, id, version).changes === 1;
      });
    },
  };
}

function createCreatureHandler(directory, remote) {
  const store = remote ? supabaseStore(remote) : localStore(directory);
  return async (req, url, send, user, readBody) => {
    const master = user.id;
    if (!master || !['mestre', 'proprietario'].includes(user.papel)) return send(403, { error: 'Acesso restrito ao mestre.' });
    if (url.searchParams.get('conta') !== master) return send(409, { error: 'A conta mudou. Recarregue a página.' });
    if (req.method === 'GET') {
      const cursor = url.searchParams.get('cursor') || '';
      if (cursor && !idPattern.test(cursor)) return send(400, { error: 'Página inválida.' });
      const rows = await store.list(master, cursor);
      return send(200, {
        criaturas: rows.map(({ id, dados, versao, atualizado_em }) => ({ ...dados, id, versao, atualizado_em })),
        cursor: rows.length === pageSize ? rows.at(-1).id : null,
      });
    }
    // Duas imagens de até 8 MiB, com a expansão de base64 e o texto da ficha.
    const body = await readBody(req, 24 * 1024 * 1024).catch(() => null);
    const { id, versao, dados, importar } = body || {};
    if (typeof id !== 'string' || !idPattern.test(id) ||
        (versao != null && (typeof versao !== 'string' || !versionPattern.test(versao))) ||
        (req.method === 'DELETE' ? !versao : !validDraft(dados))) {
      return send(400, { error: 'Confira a ficha e as imagens de até 8 MB cada.' });
    }
    const row = req.method === 'DELETE' ? null : { dados, versao: randomUUID(), atualizado_em: new Date().toISOString() };
    const changed = await store.change(master, id, versao, row);
    if (!changed && importar === true && !versao) return send(200, { existente: true });
    if (!changed) return send(409, { error: 'A criatura foi alterada ou excluída em outro dispositivo. Reabra Encontros para atualizar.' });
    return send(200, { id, versao: row?.versao, atualizado_em: row?.atualizado_em });
  };
}

module.exports = { route, createCreatureHandler };
