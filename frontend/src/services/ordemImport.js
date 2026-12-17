import JSZip from 'jszip';
import { attributes, newOrdemSheet, normalizeOrdem, ordemId, rituals, skills } from './ordemSheet';

const MB = 1024 * 1024;
const list = value => Array.isArray(value) ? value : [];
const text = value => typeof value === 'string' ? value.trim() : '';
const key = value => normalizeOrdem(text(value)).replace(/[^a-z0-9]/g, '');
const number = (value, fallback = 0) => {
  const n = typeof value === 'number' ? value : parseFloat(text(value));
  return Number.isFinite(n) ? n : fallback;
};
const nameOf = item => text(item?.name ?? item?.nome ?? item?.label ?? item?.title ?? item?.sigla ?? item);
const index = data => new Map((Array.isArray(data)
  ? data.map(item => [nameOf(item), item])
  : Object.entries(data || {})).map(([name, value]) => [key(name), value]));
const plain = value => text(value).replace(/<\/(?:p|div)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();

function miniKraken(sheet, warnings) {
  const snapshot = sheet.snapshot;
  const blocks = Object.values(snapshot.blockData || {}).filter(Boolean);
  const fields = new Map();
  const bars = new Map();
  const stats = {};
  const training = {};
  const notes = [];
  for (const block of blocks) {
    for (const field of list(block.fields)) {
      if (field.type === 'checkbox') {
        fields.set(key(field.label), field.valueBoolean === true);
        continue;
      }
      const selected = list(field.options).find(o => o.id === field.valueSelectId);
      const value = selected?.label || text(field.valueText) || (field.type === 'number' ? field.valueNumber : null);
      if (value != null) fields.set(key(field.label), value);
    }
    for (const bar of list(block.bars)) bars.set(key(bar.label), bar);
    for (const attr of list(block.attributes)) stats[attr.label] = attr.value;
    const levels = list(block.trainingLevels);
    for (const skill of list(block.skills)) {
      const level = levels.findIndex(l => l.id === skill.training);
      training[skill.name] = { rank: level >= 0 ? level * 5 : skill.rank, extra: skill.miscBonus };
    }
    if (plain(block.content)) notes.push([text(block.title), plain(block.content)].filter(Boolean).join('\n'));
  }
  // The attribute canvas supplies the values referenced by formula-based attributes.
  for (const block of blocks) {
    for (const spot of list(block.hotspots)) if (spot.value != null) stats[spot.label] = spot.value;
  }
  const panel = snapshot.resourcePanelData;
  const schemas = new Map(list(panel?.resourceSchemas).map(s => [s.id, key(s.name)]));
  const data = {
    nome: sheet.name, attributes: stats, skills: training, resources: Object.fromEntries(bars),
    nex: fields.get('nex') ?? bars.get('nex')?.current, classe: fields.get('classe'),
    origem: fields.get('origem'), trilha: fields.get('trilha'), limitePe: fields.get('limitedepeturno'),
    afinidade: /^escolha/i.test(fields.get('afinidade')) ? '' : fields.get('afinidade'),
    defenseBonus: fields.get('bonusdefesa'), displacement: bars.get('deslocamento')?.current,
    inventoryPrestige: fields.get('pontosdeprestigio'), level: fields.get('nivel'),
    horrorRules: { experience: fields.get('separarnexnivel'), determination: fields.get('jogarsemsanidade') },
    abilities: [], inventory: [], rituals: [],
  };
  for (const card of list(panel?.resourceCards)) {
    const type = schemas.get(card.schemaId);
    if (!nameOf(card)) { warnings.add('Há cartões sem nome que precisam de revisão manual.'); continue; }
    if (type === 'origens') data.origem = nameOf(card);
    else if (type === 'trilhas') data.trilha = nameOf(card);
    else if (type === 'equipamentos') data.inventory.push(card);
    else if (type === 'rituais') data.rituals.push(card);
    else if (['habilidades', 'poderes', 'habilidadesdetrilha'].includes(type)) data.abilities.push(card);
    else notes.push(nameOf(card));
  }
  for (const field of ['Patente', 'Crédito', 'Equipe', 'Pontos de prestígio']) {
    if (fields.has(key(field))) notes.push(field + ': ' + fields.get(key(field)));
  }
  data.notes = notes.join('\n\n');
  warnings.add('Fórmulas, macros e layout da Mini Kraken não são transferidos. Confira os valores e cartões.');
  return data;
}

const grades = new Map([['destreinado', 0], ['treinado', 5], ['veterano', 10], ['expert', 15]]);
const inventoryTypes = new Set(['arma', 'municao', 'protecao', 'geral', 'amaldicoado']);
function entries(items) {
  return list(items).filter(nameOf).map(item => ({
    id: ordemId(), name: nameOf(item),
    detail: plain(item.detail ?? item.description ?? item.descricao ?? item.descrição),
  }));
}

export function convertOrdem(json) {
  const warnings = new Set();
  const source = json?.sheet ?? json?.personagem ?? json?.character ?? json?.ficha ?? json;
  const data = source?.snapshot ? miniKraken(source, warnings) : source;
  const sheet = newOrdemSheet();
  const stats = index(data?.attributes ?? data?.atributos ?? data);
  let found = 0;
  for (const [abbr, label] of Object.entries(attributes)) {
    const attr = stats.get(key(abbr)) ?? stats.get(key(label));
    const value = number(attr?.value ?? attr?.valor ?? attr, null);
    if (value != null) { sheet.attributes[abbr] = value; found++; }
  }
  if (!found || (!nameOf(data) && data?.nex == null && !data?.classe)) {
    throw new Error('Ficha de Ordem não reconhecida. Confira o nome e os atributos no JSON.');
  }
  if (found < 5) warnings.add('Atributos ausentes receberam o valor inicial 1.');
  sheet.nome = nameOf(data) || 'Novo agente';
  sheet.jogador = text(data.jogador ?? data.player);
  sheet.classe = nameOf(data.classe ?? data.class);
  if (data.survivorStage != null) sheet.survivorStage = Math.min(5, Math.max(1, Math.trunc(number(data.survivorStage, 1))));
  sheet.origem = nameOf(data.origem ?? data.origin);
  sheet.trilha = nameOf(data.trilha ?? data.path);
  sheet.afinidade = nameOf(data.afinidade ?? data.affinity);
  sheet.nex = Math.max(0, Math.min(99, number(data.nex ?? data.NEX, 5)));
  sheet.limitePe = number(data.limitePe ?? data.limitePE, Math.max(1, Math.floor(sheet.nex / 5) + Number(sheet.nex === 99)));
  sheet.defenseBonus = number(data.defenseBonus ?? data.bonusDefesa);
  sheet.displacement = number(data.displacement ?? data.deslocamento, 9);
  sheet.inventoryPrestige = number(data.inventoryPrestige ?? data.prestigio);
  if (data.horrorRules?.experience || data.horrorRules?.determination) {
    sheet.horrorRules = {
      experience: data.horrorRules.experience === true,
      determination: data.horrorRules.determination === true,
    };
    if (sheet.horrorRules.experience) sheet.level = number(data.level, 1);
  }
  sheet.conditions = text(data.conditions ?? data.condicoes);
  sheet.notes = text(data.notes ?? data.anotacoes ?? data.anotações);
  const resources = index(data.resources ?? data.recursos ?? data.status ?? data);
  const aliasesByResource = {
    pv: ['pv','vida','hp','pontosdevida'], pe: ['pe','esforco','pontosdeesforco'], san: ['san','sanidade','sanity'],
  };
  if (resources.has('pd') || resources.has('determinacao')) aliasesByResource.pd = ['pd','determinacao'];
  for (const [id, aliases] of Object.entries(aliasesByResource)) {
    const r = aliases.map(alias => resources.get(alias)).find(v => v != null);
    const separate = suffix => aliases.map(alias => resources.get(alias + suffix)).find(v => v != null);
    const max = number(r?.max ?? r?.maximo ?? r?.máximo ?? separate('max') ?? separate('maximo') ?? separate('maxima'), null);
    const current = number(r?.current ?? r?.atual ?? r?.value ?? r?.valor ?? r ?? separate('atual'), max);
    if (current == null) warnings.add('Recurso ausente ou inválido: ' + id.toUpperCase());
    sheet.resources[id] = { current: current ?? 0, max: max ?? current ?? 0, temp: number(r?.temp ?? r?.temporary ?? r?.temporario) };
  }
  const training = index(data.skills ?? data.pericias ?? data.perícias);
  for (const [name] of skills) {
    const s = training.get(key(name));
    if (s == null) continue;
    const grade = s.rank ?? s.treino ?? s.treinamento ?? s.training ?? s;
    const rank = grades.get(key(grade)) ?? number(grade);
    sheet.skills[name] = { rank: [1,2,3].includes(rank) ? rank * 5 : rank, extra: number(s.extra ?? s.miscBonus ?? s.bonus) };
  }
  sheet.abilities = entries(data.abilities ?? data.habilidades ?? data.poderes);
  sheet.inventory = list(data.inventory ?? data.inventario ?? data.inventário ?? data.itens).filter(nameOf).map(item => ({
    id: ordemId(), name: nameOf(item),
    type: inventoryTypes.has(key(item.type ?? item.tipo)) ? key(item.type ?? item.tipo) : 'geral',
    detail: plain(item.detail ?? item.description ?? item.descricao ?? item.descrição),
    spaces: number(item.spaces ?? item.espacos, 1), quantity: number(item.quantity ?? item.quantidade, 1),
    category: String(item.category ?? item.categoria ?? '0'),
    damage: text(item.damage ?? item.dano),
  }));
  sheet.attacks = list(data.attacks ?? data.ataques).filter(nameOf).map(item => ({
    id: ordemId(), name: nameOf(item), skill: key(item.skill ?? item.pericia) === 'pontaria' ? 'Pontaria' : 'Luta',
    detail: text(item.detail ?? item.damage ?? item.dano),
  }));
  for (const item of list(data.rituals ?? data.rituais).filter(nameOf)) {
    const ritual = rituals.find(r => key(r.name) === key(nameOf(item)));
    if (ritual) sheet.rituals.push(ritual.name);
    else {
      warnings.add('Rituais fora do catálogo foram para as anotações.');
      sheet.notes += '\nRitual: ' + nameOf(item) + ' ' + plain(item.description ?? item.descricao);
    }
  }
  return { sheet, warnings: [...warnings] };
}

// Stop inflation at the actual byte limit, even if the archive reports a smaller size.
function unpack(entry, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const stream = entry.internalStream('uint8array');
    stream.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        stream.pause();
        reject(new Error('Conteúdo descompactado grande demais.'));
      } else chunks.push(chunk);
    }).on('error', reject).on('end', () => resolve(new Blob(chunks))).resume();
  });
}

function read(blob, method) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader[method](blob);
  });
}

export async function importOrdemFile(file) {
  if (file.size > 20 * MB) throw new Error('O arquivo excede 20 MB.');
  if (!/\.(json|esheet)$/i.test(file.name)) throw new Error('Selecione um arquivo .json ou .esheet.');
  let zip, payload = file;
  if (/\.esheet$/i.test(file.name)) {
    try { zip = await JSZip.loadAsync(await read(file, 'readAsArrayBuffer')); }
    catch { throw new Error('Arquivo .esheet inválido ou corrompido.'); }
    const entry = zip.file(/(^|\/)sheet(\.json)?$/i)[0];
    if (!entry) throw new Error('O .esheet não contém sheet.json.');
    payload = await unpack(entry, 10 * MB);
  }
  let json;
  try { json = JSON.parse(await read(payload, 'readAsText')); }
  catch { throw new Error('JSON inválido. Confira se a exportação está completa.'); }
  return importOrdemData(json, zip);
}

const portraitLimit = 6 * MB;
const imageData = /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/]+={0,2}$/i;

export async function readPortraitFile(file) {
  if (file.size > portraitLimit) throw new Error('O retrato deve ter até 6 MB.');
  const data = await read(file, 'readAsDataURL');
  if (!imageData.test(data)) throw new Error('Use uma imagem PNG, JPG, WebP, AVIF ou GIF.');
  return data;
}

function portraitOf(data) {
  for (const field of ['portrait', 'photo', 'foto', 'avatar', 'retrato', 'imagem', 'image', 'photoURL',
    'photoUrl', 'fotoUrl', 'urlFoto', 'imageUrl', 'avatarUrl', 'profilePicture', 'fotoPerfil', 'fotoPersonagem']) {
    const value = data?.[field];
    const src = text(value?.url ?? value?.src ?? value?.data ?? value);
    if (src) return src;
  }
  return '';
}

async function downloadPortrait(src) {
  const url = new URL(src);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Endereço de retrato inválido.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    if (['cdn.erpg.app', 'firebasestorage.googleapis.com'].includes(url.hostname)) {
      const { urlApi } = await import('./personagemApi');
      const remote = await fetch(urlApi('/ordem/retrato'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ src: url.href }), signal: controller.signal,
      }).catch(() => null);
      if (remote?.ok) {
        const { portrait } = await remote.json();
        if (imageData.test(portrait)) return portrait;
      }
    }
    const response = await fetch(url.href, {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal,
    });
    if (!response.ok || Number(response.headers.get('content-length')) > portraitLimit) throw new Error('Retrato indisponível.');
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > portraitLimit) throw new Error('Retrato muito grande.');
      chunks.push(value);
    }
    const type = response.headers.get('content-type')?.split(';')[0];
    const data = await read(new Blob(chunks, { type }), 'readAsDataURL');
    if (!imageData.test(data)) throw new Error('Formato de retrato inválido.');
    return data;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export async function importOrdemData(json, zip) {
  const result = convertOrdem(json);
  const source = json.sheet ?? json.personagem ?? json.character ?? json.ficha ?? json;
  const photo = portraitOf(source) || portraitOf(json) ||
    portraitOf(source.snapshot?.characterPreviewTabs?.[0]?.data);
  if (!photo) return result;
  const match = /^esheet:\/\/(images\/[\w.-]+\.(webp|png|jpe?g|gif|avif))$/i.exec(photo);
  try {
    const entry = match && zip?.file(match[1]);
    if (entry) {
      const image = await unpack(entry, portraitLimit);
      const type = 'image/' + match[2].toLowerCase().replace(/^jpg$/, 'jpeg');
      result.sheet.portrait = await read(image.slice(0, image.size, type), 'readAsDataURL');
    } else {
      const asset = match && list(json.images).find(item => item?.path === match[1]);
      let src = match ? text(asset?.sourceUrls?.[0] ?? asset?.sourceUrl) : photo;
      if (/^https:\/\//i.test(src)) {
        result.sheet.portrait = await downloadPortrait(src);
      } else {
        src = src.replace(/\s/g, '');
        if (src.length > portraitLimit * 4 / 3 + 64 || !imageData.test(src)) throw new Error('Retrato ausente ou inválido.');
        result.sheet.portrait = src;
      }
    }
  } catch {
    result.warnings.push('Não foi possível carregar o retrato. Selecione uma imagem de até 6 MB ou use o .esheet original.');
  }
  return result;
}
