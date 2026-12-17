const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const { importCris, readAgent } = require('./index.cjs');
const { fetchPortrait, allowedPortrait } = require('./portrait.cjs');
const { announcedEndpoint } = require('./browser.cjs');
const { shouldInstall } = require('./setup.cjs');

test('instala o Chromium no build da API na Render sem afetar o frontend', () => {
  assert.equal(shouldInstall({ RENDER: 'true', RENDER_SERVICE_TYPE: 'web' }, 'linux', true), true);
  assert.equal(shouldInstall({ RENDER_SERVICE_ID: 'srv-test' }, 'linux', true), true);
  assert.equal(shouldInstall({ RENDER: 'true', RENDER_SERVICE_TYPE: 'static' }, 'linux', true), false);
  assert.equal(shouldInstall({ VERCEL: '1' }, 'linux', true), false);
  assert.equal(shouldInstall({}, 'win32', true), false);
  assert.equal(shouldInstall({}, 'linux', false), true);
});

test('reconhece o anúncio local completo do Headless Shell', () => {
  const address = 'ws://127.0.0.1:43017/devtools/browser/abc-123';
  assert.equal(announcedEndpoint('DevTools listening on ' + address + '\n'), address);
  assert.equal(announcedEndpoint('DevTools listening on ' + address), undefined);
  assert.equal(announcedEndpoint('DevTools listening on ws://example.org:80/devtools/browser/abc\n'), undefined);
});

test('restringe retratos às origens de imagens dos dois serviços', async () => {
  const src = 'https://cdn.erpg.app/users/u/character/a.webp';
  assert.ok(allowedPortrait(src));
  assert.ok(allowedPortrait('https://firebasestorage.googleapis.com/v0/b/cris-ordem-paranormal.appspot.com/o/images%2Fa.jpg?alt=media'));
  assert.equal(allowedPortrait('https://cdn.erpg.app.example/users/u/character/a.webp'), false);
  assert.equal(allowedPortrait('https://cdn.erpg.app/users/u/character/../../secret'), false);
  await assert.rejects(fetchPortrait(src, async () => new Response('<html>')), /Formato/);
  const portrait = await fetchPortrait(src, async (_, options) => {
    assert.equal(options.redirect, 'error');
    return new Response('RIFF1234WEBP');
  });
  assert.match(portrait, /^data:image\/webp;base64,/);
});

test('lê a estrutura de um agente público com NEX zero', () => {
  const dom = new JSDOM(`
    <div class="info-line"><h3>PERSONAGEM</h3><input value="Agente"></div>
    <img alt="foto agente" src="https://example.org/portrait.jpg">
    ${['str','dex','int','pre','con'].map((css,i) => '<button class="attr '+css+'">'+i+'</button>').join('')}
    <div class="pe"><input value="0%"><input value="1"></div>
    <div class="info-bar-container">VIDA<div class="inputs-container"><input value="0"><input value="10"></div></div>
    <table><tbody><tr><td></td><td><button>Luta*</button></td><td></td><td></td>
    <td><button disabled>5</button></td><td><input value="2"></td></tr></tbody></table>`);
  global.document = dom.window.document;
  try {
    const agent = readAgent();
    assert.equal(agent.nex, '0%');
    assert.equal(agent.portrait, 'https://example.org/portrait.jpg');
    assert.deepEqual(agent.resources.VIDA, {current:'0',max:'10'});
    assert.deepEqual(agent.skills.Luta, {rank:5,extra:2});
    assert.deepEqual(agent.attributes, { FOR:0, AGI:1, INT:2, PRE:3, VIG:4 });
  } finally { dom.window.close(); delete global.document; }
});

test('rejeita URLs arbitrárias e fecha o navegador ao encontrar uma ficha privada', async () => {
  assert.equal((await importCris('https://example.org')).statusCode, 400);
  let closed = false;
  const result = await importCris('01234567890123456789', async () => ({
    visit: async () => async () => 'private', close: async () => { closed = true; },
  }));
  assert.equal(result.statusCode, 403);
  assert.equal(closed, true);
});
