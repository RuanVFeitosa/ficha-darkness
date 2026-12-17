const { createHash, randomBytes, randomInt } = require('node:crypto');

const uuid = value => typeof value === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
const hash = key => createHash('sha256').update(key).digest('hex');
const clean = value => typeof value === 'string' ? value.trim() : '';
const dice = /^([1-9]|[1-9]\d|100)d(4|6|8|10|12|20|100)([+-]\d{1,3})?$/;
const fields = 'id,tipo,titulo,texto,dados,categoria,fonte,pagina';
const categories = ['Origens', 'Classes', 'Poderes', 'Rituais', 'Habilidades', 'Criaturas', 'Itens', 'Armas', 'Outros'];

function material(input) {
  const titulo = clean(input?.titulo), texto = clean(input?.texto), dados = clean(input?.dados).toLowerCase();
  const categoria = input?.categoria ?? 'Outros';
  if (!categories.includes(categoria) || !['Homebrew', 'Suplemento'].includes(input?.tipo) ||
      !titulo || titulo.length > 100 || !texto || texto.length > 30000 || (dados && !dice.test(dados))) return null;
  return { titulo, texto, dados, tipo: input.tipo, categoria };
}

function createLobby(readBody, remote) {
  return async function handleLobby(req, send, master) {
    if (!remote) return send(503, { error: 'A biblioteca privada requer uma campanha online.' });
    const body = await readBody(req, master ? 4 * 1024 * 1024 : 160000).catch(() => null);
    if (!uuid(body?.campanha)) return send(400, { error: 'Campanha inválida.' });
    const { campanha, acao, membro, chave, id } = body;
    const scope = { campanha_id: 'eq.' + campanha };
    const query = (table, filters, method = 'GET', data) => remote('?' + new URLSearchParams(filters), {
      method, headers: { Prefer: method === 'POST' ? 'return=minimal,resolution=merge-duplicates' : 'return=minimal' },
      body: data && JSON.stringify(data),
    }, table);
    const listMaterials = async () => {
      const rows = [];
      const limit = 500;
      while (true) {
        const page = await query('lobby_materiais', {
          ...scope, select: fields, order: 'criado_em.desc,pagina.asc,id.asc', limit, offset: rows.length,
        });
        rows.push(...page);
        if (page.length < limit) return rows;
      }
    };
    const denied = () => send(403, { error: 'Acesso indisponível. Confira o vínculo e a chave com o mestre.' });
    const invalid = () => send(400, { error: 'Confira os campos do lobby.' });
    try {
      let novaChave, importados;
      if (master) {
        const target = { id: 'eq.' + campanha };
        const [row] = await query('campanhas', { ...target, select: 'lobby_mestre,lobby_sinopse' });
        const owner = master.papel === 'proprietario';
        if (!row || (!owner && row.lobby_mestre !== master.id)) {
          return send(403, { error: 'Peça ao proprietário para atribuir este lobby à sua conta de mestre.' });
        }
        if (acao === 'sinopse') {
          if (typeof body.sinopse !== 'string' || body.sinopse.length > 6000) return invalid();
          row.lobby_sinopse = body.sinopse.trim();
          await query('campanhas', target, 'PATCH', { lobby_sinopse: row.lobby_sinopse });
        } else if (acao === 'atribuir') {
          if (!owner || !(body.mestre === null || uuid(body.mestre))) return denied();
          await query('campanhas', target, 'PATCH', { lobby_mestre: body.mestre });
          row.lobby_mestre = body.mestre;
        } else if (acao === 'gerar' || acao === 'revogar') {
          if (!uuid(membro)) return invalid();
          if (acao === 'gerar') {
            const [link] = await query('membros_campanha', { ...scope, id: 'eq.' + membro, select: 'ficha_id' });
            if (!link) return denied();
            novaChave = randomBytes(18).toString('hex');
            await query('lobby_acessos', { on_conflict: 'membro_id' }, 'POST', {
              campanha_id: campanha, membro_id: membro, ficha_id: link.ficha_id, chave_hash: hash(novaChave),
            });
          } else {
            await query('lobby_acessos', { ...scope, membro_id: 'eq.' + membro }, 'DELETE');
          }
        } else if (acao === 'importar') {
          if (!Array.isArray(body.itens) || !body.itens.length || body.itens.length > 800) return invalid();
          const rows = [];
          for (const entry of body.itens) {
            const item = material(entry);
            const fonte = clean(entry?.fonte);
            if (!item || !fonte || fonte.length > 255 || !Number.isSafeInteger(entry.pagina) || entry.pagina < 1) return invalid();
            const importacao = hash(JSON.stringify([item.tipo, item.titulo, item.texto]));
            rows.push({ ...item, campanha_id: campanha, fonte, pagina: entry.pagina, importacao });
          }
          const inserted = await remote('?on_conflict=campanha_id,importacao&select=id', {
            method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
            body: JSON.stringify(rows),
          }, 'lobby_materiais');
          importados = inserted.length;
        } else if (acao === 'salvar') {
          const item = material(body);
          if (!item || (id != null && !uuid(id))) return invalid();
          if (id) await query('lobby_materiais', { ...scope, id: 'eq.' + id }, 'PATCH', item);
          else await query('lobby_materiais', {}, 'POST', { ...item, campanha_id: campanha });
        } else if (acao === 'excluir' && uuid(id)) {
          await query('lobby_materiais', { ...scope, id: 'eq.' + id }, 'DELETE');
        } else if (acao !== 'listar') return invalid();
        const [acessos, materiais] = await Promise.all([
          query('lobby_acessos', { ...scope, select: 'membro_id' }),
          listMaterials(),
        ]);
        return send(200, { materiais, acessos: acessos.map(item => item.membro_id), novaChave, importados,
          proprietario: owner, mestre: row.lobby_mestre, sinopse: row.lobby_sinopse });
      }

      // A chave é específica do vínculo e desaparece com ele por FK.
      if (!uuid(membro) || typeof chave !== 'string' || !/^[a-f0-9]{36}$/.test(chave)) return denied();
      const [access] = await query('lobby_acessos', {
        ...scope, membro_id: 'eq.' + membro, chave_hash: 'eq.' + hash(chave), select: 'membro_id',
      });
      if (!access) return denied();
      if (acao === 'validar') return send(200, { ativo: true });
      if (acao === 'rolar' && uuid(id)) {
        const [item] = await query('lobby_materiais', { ...scope, id: 'eq.' + id, select: 'dados' });
        const match = item?.dados?.match(dice);
        if (!match) return invalid();
        const faces = Array.from({ length: Number(match[1]) }, () => randomInt(1, Number(match[2]) + 1));
        return send(200, { faces, total: faces.reduce((sum, value) => sum + value, Number(match[3] || 0)) });
      }
      if (acao !== 'listar') return denied();
      return send(200, { materiais: await listMaterials() });
    } catch {
      return send(502, { error: 'Falha ao sincronizar o lobby. Verifique a conexão e a migração do banco.' });
    }
  };
}

module.exports = { createLobby };
