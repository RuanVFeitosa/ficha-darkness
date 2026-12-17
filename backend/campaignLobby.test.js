const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { createLobby } = require('./campaignLobby');
const { createMasterAccounts } = require('./masterAccounts');

test('a sessão define o mestre da nova campanha e protege o gerenciamento', async () => {
  const mestre = { id: randomUUID(), nome: 'Lia', papel: 'mestre' };
  const accounts = createMasterAccounts({
    ownerCode: '90127834', readBody: async req => req.body,
    store: { find: async () => mestre },
    createCampaign3D: async payload => payload,
    handleLobby: (req, send, user) => send(200, user),
  });
  const post = (pathname, body, token) => accounts({
    method: 'POST', socket: { remoteAddress: 'localhost' }, body,
    headers: token ? { authorization: 'Bearer ' + token } : {},
  }, new URL(pathname, 'http://localhost'), (status, data) => ({ status, ...data }));
  assert.equal((await post('/api/mestres/lobby', { papel: 'proprietario' })).status, 401);
  const { token } = await post('/api/mestres/entrar', { codigo: '4321' });
  assert.equal((await post('/api/mestres/lobby', {}, token)).id, mestre.id);
  const created = await post('/api/mestres/campanhas-2d', {
    nome: 'Arquivo', sistema: 'ordem', lobby_mestre: randomUUID(), tabletop_tipo: '3d',
  }, token);
  assert.equal(created.campanha.lobby_mestre, mestre.id);
  assert.equal(created.campanha.tabletop_tipo, '2d');
  assert.equal((await post('/api/master/campanhas-3d', {}, token)).status, 403);
});

test('materiais, chaves, rolagens e gestão ficam restritos ao lobby correto', async () => {
  const campanha = randomUUID(), outra = randomUUID(), membro = randomUUID();
  const mestre = { id: randomUUID(), papel: 'mestre' };
  const db = {
    campanhas: [{ id: campanha, lobby_mestre: mestre.id }, { id: outra, lobby_mestre: null }],
    membros_campanha: [{ campanha_id: campanha, id: membro, ficha_id: 'ordem:ana' }],
    lobby_acessos: [], lobby_materiais: [{ campanha_id: outra, id: randomUUID(), dados: '1d6' }],
  };
  const handle = createLobby(async req => req, async (query, { method, body }, table) => {
    const filters = [...new URLSearchParams(query)].filter(([, value]) => value.startsWith('eq.'));
    const matches = row => filters.every(([field, value]) => row[field] === value.slice(3));
    if (method === 'GET') {
      const params = new URLSearchParams(query);
      const offset = Number(params.get('offset'));
      return db[table].filter(matches).slice(offset, offset + Number(params.get('limit') || 1000));
    }
    if (method === 'DELETE') db[table] = db[table].filter(row => !matches(row));
    if (method === 'PATCH') db[table].filter(matches).forEach(row => Object.assign(row, JSON.parse(body)));
    if (method === 'POST') {
      const item = JSON.parse(body);
      if (Array.isArray(item)) {
        assert.equal(new URLSearchParams(query).get('on_conflict'), 'campanha_id,importacao');
        const added = item.filter(entry => !db[table].some(row =>
          row.campanha_id === entry.campanha_id && row.importacao === entry.importacao));
        db[table].push(...added);
        return added;
      }
      if (table === 'lobby_acessos') db[table] = db[table].filter(row => row.membro_id !== item.membro_id);
      db[table].push({ id: randomUUID(), ...item });
    }
  });
  const call = (payload, user) => handle({ campanha, membro, acao: 'listar', ...payload },
    (status, data) => ({ status, ...data }), user);
  assert.equal((await call({}, { ...mestre, id: randomUUID() })).status, 403);
  assert.equal((await call({ acao: 'atribuir', mestre: mestre.id }, mestre)).status, 403);
  assert.equal((await call({ acao: 'gerar', membro: randomUUID() }, mestre)).status, 403);
  const { novaChave: chave } = await call({ acao: 'gerar' }, mestre);
  assert.ok(chave && !JSON.stringify(db).includes(chave));
  const material = { acao: 'salvar', titulo: 'Eco', tipo: 'Homebrew', texto: 'Efeito', dados: '2d6+3' };
  assert.equal((await call({ ...material, dados: '999999d6' }, mestre)).status, 400);
  assert.equal((await call({ ...material, chave })).status, 403);
  assert.equal((await call(material, mestre)).status, 200);
  assert.equal((await call({ chave, campanha: outra })).status, 403);
  assert.equal((await call({ chave, membro: randomUUID() })).status, 403);
  const { materiais } = await call({ chave });
  assert.equal(materiais.length, 1);
  const id = materiais[0].id;
  const roll = await call({ acao: 'rolar', chave, id });
  assert.equal(roll.total, roll.faces[0] + roll.faces[1] + 3);
  assert.equal((await call({ acao: 'rolar', chave, id: db.lobby_materiais[0].id })).status, 400);
  await call({ acao: 'excluir', id }, mestre);
  assert.equal((await call({ chave })).materiais.length, 0);
  const entry = { ...material, categoria: 'Rituais', fonte: 'eco.pdf', pagina: 4, campanha_id: outra };
  const batch = { acao: 'importar', itens: [entry] };
  assert.equal((await call({ ...batch, chave })).status, 403);
  assert.equal((await call({ ...batch, campanha: outra }, mestre)).status, 403);
  assert.equal((await call({ ...batch, itens: [entry, { ...entry, categoria: 'X' }] }, mestre)).status, 400);
  assert.equal((await call(batch, mestre)).importados, 1);
  assert.equal((await call(batch, mestre)).importados, 0);
  assert.equal((await call({ chave })).materiais[0].categoria, 'Rituais');
  db.lobby_materiais.push(...Array.from({ length: 1000 }, () => ({ campanha_id: campanha, id: randomUUID() })));
  assert.equal((await call({ chave })).materiais.length, 1001);
  assert.equal((await call({}, mestre)).materiais.length, 1001);
  const next = await call({ acao: 'gerar' }, mestre);
  assert.equal((await call({ chave })).status, 403);
  await call({ acao: 'revogar' }, mestre);
  assert.equal((await call({ chave: next.novaChave })).status, 403);
});
