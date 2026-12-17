export const categories = ['Origens', 'Classes', 'Poderes', 'Rituais', 'Habilidades', 'Criaturas', 'Itens', 'Armas', 'Outros'];
const singular = ['origem', 'classe', 'poder', 'ritual', 'habilidade', 'criatura', 'item', 'arma'];
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const title = s => s.replace(/\.?\s+[—–_-]+$/, '').replace(/- +/g, '-').trim().slice(0, 100);
const tag = /^[^a-z0-9]*(sangue|conhecimento|morte|energia|medo)\s*[1-4](?:º|°)?(?: circulo)?[^a-z0-9]*$/;
const short = s => s.length <= 78 && !/[.:;,!?]$/.test(s) && !s.includes(':');

// As marcações apontam para o início de cada regra. O corpo pode continuar na próxima coluna ou página.
export function parseMaterials(pages, filename, tipo, override = '') {
  const fonte = filename.slice(-255);
  const lines = pages.flatMap((page, i) => page.map(line => {
    const text = line.text.replace(/\s+/g, ' ').trim();
    return { ...line, text, key: norm(text), pagina: i+1 };
  }).filter((l,j) => /[\p{L}\d]/u.test(l.text) && !(j === page.length-1 && /^\d{1,4}$/.test(l.text))));
  if (!lines.length) return [];
  const marks = new Map();
  const mark = (i, categoria, name = lines[i]?.text, skip = 1) => {
    if (i >= 0 && name && !marks.has(i)) marks.set(i, { categoria, titulo: title(name), skip });
  };
  let section = '', nextName = false;
  const headings = new Set();
  lines.forEach(({ key, text, height }, i) => {
    const before = lines[i-1], after = lines[i+1];
    const label = categories.find(c => norm(c) === key || key.startsWith(norm(c) + ' de '));
    if (label || singular.includes(key)) {
      section = label || categories[singular.indexOf(key)];
      nextName = true;
      headings.add(i);
      const split = key === 'habilidades' && /^d[aeo] /i.test(after?.text);
      if (split) headings.add(i+1);
      const header = split ? text + ' ' + after.text : text;
      if (/^habilidades d[aeo] /i.test(header) && !marks.size && i > 0 && lines.some(l => /\bnex\b/.test(l.key))) {
        const name = header.split(' ').slice(2).join(' ').toLowerCase();
        mark(0, 'Classes', name.charAt(0).toUpperCase()+name.slice(1), 0);
      }
      return;
    }
    if (headings.has(i)) return;
    if (section === 'Habilidades' && nextName &&
        (lines[i].confidence < 65 || !/^[\p{L}\d]/u.test(text))) {
      const header = before.key.startsWith('de ') ? 'Habilidades de '+before.text[3]+before.text.slice(4).toLowerCase() : before.text;
      mark(i, section, header, 0);
      section = '';
      nextName = false;
      return;
    }
    const prefix = key.match(/^(origem|classe|poder|ritual|habilidade|criatura|item|arma)\s*[:—–-]\s*/);
    if (prefix) {
      section = categories[singular.indexOf(prefix[1])];
      mark(i, section, text.slice(prefix[0].length));
      nextName = false;
      return;
    }
    if (/^execucao\b/.test(key) || tag.test(key)) {
      // Faixas coloridas às vezes viram siglas ilegíveis entre o título e a execução.
      const noisyTag = before?.confidence < 50 && /^[A-ZÀ-Ý\W\d]{2,16}$/.test(before.text) &&
        lines[i-2]?.height > before.height && short(lines[i-2].text);
      const start = i - (tag.test(before?.key) || noisyTag ? 2 : 1);
      if (start >= 0 && !headings.has(start) && short(lines[start].text)) mark(start, 'Rituais');
      section = 'Rituais';
    } else if (/^pericias treinadas\b/.test(key) && before && short(before.text) && section !== 'Classes') {
      mark(i-1, 'Origens');
    } else if (/^pontos de vida iniciais/.test(key) && before && short(before.text)) {
      mark(i-1, 'Classes');
    } else if (/^(.{1,65}\s+)?vd\s*:?\s*\d+\b/.test(key)) {
      const pos = key.indexOf('vd');
      if (pos) mark(i, 'Criaturas', text.slice(0,pos), 0);
      else if (before) mark(i-1, 'Criaturas');
      section = 'Criaturas';
    }
    const inline = text.match(/^([A-ZÀ-Ý][^.:;!?]{1,48})[.:]\s+\S/);
    const power = ['Habilidades','Poderes'].includes(section);
    if (power && inline && !/^(pre-requisito|requisito|especial|custo|efeito|afinidade|duracao)\b/.test(key)) {
      mark(i, section, inline[1], 0);
    } else if (section && short(text) && (nextName || (text === text.toUpperCase() ||
        height > after?.height*1.24 || (power && /^[A-ZÀ-Ý]/.test(text) && /[.!?]$/.test(before?.text)))) &&
        !tag.test(key) && !/^(atributos|acoes|sentidos|defesa|pericias|resistencias|deslocamento|enigma de medo|presenca perturbadora)\b/.test(key) &&
        (nextName || !['Criaturas','Rituais'].includes(section))) {
      mark(i, section);
    }
    nextName = false;
  });
  if (!marks.size || !lines.slice(0,6).some((_,i) => marks.has(i))) {
    mark(0, 'Outros', short(lines[0].text) ? lines[0].text : filename.replace(/\.[^.]+$/, ''), 0);
  }
  const starts = [...marks.keys()].sort((a,b) => a-b);
  return starts.flatMap((start, n) => {
    const { titulo, categoria, skip } = marks.get(start);
    const body = lines.slice(start+skip, starts[n+1] ?? lines.length)
      .filter((_, j) => !headings.has(start+skip+j)).map(l => l.text).join('\n').trim();
    if (!body && skip) return [];
    const parts = [];
    for (let offset = 0; offset < body.length; offset += 30000) {
      parts.push({ titulo: offset ? titulo.slice(0,90)+' · '+(parts.length+1) : titulo,
        texto: body.slice(offset,offset+30000), categoria: override || categoria,
        tipo, fonte, pagina: lines[start].pagina });
    }
    return parts;
  });
}
