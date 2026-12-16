// Runs in an anonymous browser. Only read controls rendered on public agent pages.
function readAgent() {
  const all = selector => Array.from(document.querySelectorAll(selector));
  const fields = Object.fromEntries(all('.info-line').map(row =>
    [row.querySelector('h3')?.textContent.trim(), row.querySelector('input')?.value]));
  const attributes = {};
  for (const [name, css] of Object.entries({ FOR: 'str', AGI: 'dex', INT: 'int', PRE: 'pre', VIG: 'con' })) {
    const value = document.querySelector('.attr.' + css)?.textContent.trim();
    if (!value || !Number.isFinite(Number(value))) return null;
    attributes[name] = Number(value);
  }
  const skills = {};
  for (const { cells } of all('tbody tr')) {
    const name = cells[1]?.querySelector('button')?.textContent.replace(/[+*]/g, '').trim();
    const rank = cells[4]?.querySelector('button')?.textContent;
    if (name && rank) skills[name] = { rank: Number(rank), extra: Number(cells[5]?.querySelector('input')?.value || 0) };
  }
  const resources = {};
  const bars = all('.info-bar-container');
  for (const bar of bars) {
    const label = bar.textContent.match(/VIDA|SANIDADE|ESFORÇO|DETERMINAÇÃO/i)?.[0]?.toUpperCase();
    const [current, max] = Array.from(bar.querySelectorAll('.inputs-container input'), el => el.value);
    if (label && current && max) resources[label] = { current, max };
  }
  const values = all('.pe input').map(el => el.value);
  const nex = values.find(value => value.includes('%')) || document.querySelector('.nex-button')?.textContent;
  if (!fields.PERSONAGEM || !resources.VIDA || !Object.keys(skills).length) return null;
  return {
    nome: fields.PERSONAGEM, jogador: fields.JOGADOR, classe: fields.CLASSE, origem: fields.ORIGEM,
    portrait: document.querySelector('img[alt="foto agente"]')?.src,
    attributes, skills, resources, nex, limitePe: values.at(-1),
    horrorRules: { determination: Boolean(resources.DETERMINAÇÃO) },
    displacement: document.querySelector('.desl-input-container input')?.value,
    defenseBonus: all('.defense-input input').reduce((sum, el) => sum + Number(el.value), 0),
    notes: ['PROTEÇÃO','RESISTÊNCIAS','PROFICIÊNCIAS'].filter(k => fields[k]).map(k => k + ': ' + fields[k]).join('\n'),
  };
}

function readCards() {
  return Array.from(document.querySelectorAll('.card .header')).flatMap(header => {
    const name = header.querySelector('h3')?.textContent.trim();
    if (!name) return [];
    const card = header.closest('.card');
    return [{ name, detail: Array.from(card.querySelectorAll('p'), el => el.innerText).join('\n'),
      category: header.innerText.match(/Categoria:\s*(\w+)/i)?.[1],
      spaces: header.innerText.match(/Espaços:\s*(\d+)/i)?.[1] }];
  });
}

const { openBrowser } = require('./browser.cjs');
const { setTimeout: delay } = require('node:timers/promises');

function pageState() {
  if (/ficha privada/i.test(document.body?.innerText || '')) return 'private';
  if (/não encontrad/i.test(document.body?.innerText || '')) return 'missing';
  return document.querySelector('.attr.str') && document.querySelector('tbody tr td') &&
    document.querySelector('.info-bar-container input') ? 'ready' : 'loading';
}

async function selectSection(name) {
  const tab = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === name);
  if (!tab) return false;
  const paint = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  tab.click();
  await paint();
  document.querySelectorAll('.card .header img[alt="ver mais"]').forEach(img => img.closest('button')?.click());
  await paint();
  return true;
}

function readNotes() {
  return Array.from(document.querySelectorAll('textarea'), el =>
    el.value && [el.parentElement.parentElement.querySelector('h3')?.textContent, el.value].filter(Boolean).join('\n')).filter(Boolean);
}

const failure = (statusCode, error) => ({ statusCode, payload: { error } });
let busy = false;
let nextStart = 0;

async function importCris(id, launch = openBrowser) {
  if (!/^[a-zA-Z0-9_-]{20}$/.test(id)) return failure(400, 'Identificador do CRIS inválido.');
  if (busy || Date.now() < nextStart) return failure(429, 'Importação em andamento. Tente novamente em alguns segundos.');
  busy = true;
  nextStart = Date.now() + 5000;
  let browser, timer;
  try {
    browser = await launch();
    timer = setTimeout(() => browser.close().catch(() => {}), 35000);
    const evaluate = await browser.visit(id);
    const deadline = Date.now() + 25000;
    let state;
    do {
      state = await evaluate(pageState);
      if (state === 'private') return failure(403, 'Ficha privada. Ative o acesso público no CRIS.');
      if (state === 'missing') return failure(404, 'Ficha não encontrada no CRIS.');
      if (state === 'ready') break;
      await delay(250);
    } while (Date.now() < deadline);
    if (state !== 'ready') return failure(504, 'O CRIS não carregou a ficha a tempo. Confira o acesso público.');
    const sheet = await evaluate(readAgent);
    if (!sheet) return failure(422, 'Não foi possível reconhecer a ficha pública do CRIS.');
    const warnings = ['Confira os campos na prévia. Ataques e automações do CRIS não são importados.'];
    for (const [name, field] of [['HABILIDADES','abilities'], ['RITUAIS','rituals'], ['INVENTÁRIO','inventory'], ['DESCRIÇÃO','notes']]) {
      try {
        if (!await evaluate(selectSection, name)) throw new Error('Seção indisponível.');
        if (field === 'notes') {
          const notes = await evaluate(readNotes);
          sheet.notes = [sheet.notes, ...notes].filter(Boolean).join('\n\n');
        } else {
          sheet[field] = await evaluate(readCards);
        }
      } catch { warnings.push('Revise a seção ' + name + ' no CRIS.'); }
    }
    return { statusCode: 200, payload: { sheet, warnings } };
  } catch (error) {
    console.warn('[CRIS]', error.message);
    if (!browser) return failure(503, 'Não foi possível iniciar o Edge ou Chromium no servidor. Confira o registro da API.');
    return failure(502, 'Não foi possível carregar o agente. Confira o link e o acesso público no CRIS.');
  } finally {
    clearTimeout(timer);
    if (browser) await browser.close().catch(() => {});
    busy = false;
  }
}

module.exports = { importCris, readAgent, readCards };
