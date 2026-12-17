const equipment = /^(equipamentos?( gerais)?|acessorios|explosivos|itens (operacionais|gerais|amaldicoados)|protecoes|municoes|vestimentas|ferramentas|medicamentos)$/;
const weapons = /^armas(?: simples| taticas| pesadas| de fogo| de disparo| brancas| corpo a corpo| a distancia)?$/;
const bullet = /^(?:I\s+|[•◆♦❖*%▪►-]+\s*)/;
const stat = /^(pre-requisito|requisito|especial|custo|efeito|afinidade|duracao|alcance|alvo|categoria|espacos?|dano|critico|tipo|defesa|resistencia|teste|exemplo|nota|nex)\b/;

export function entrySection(key) {
  if (weapons.test(key)) return 'Armas';
  if (equipment.test(key)) return 'Itens';
  return '';
}

// Livros costumam iniciar o parágrafo com o nome em versalete, seguido de ponto.
export function inlineEntry(line) {
  const text = line.text.replace(bullet, '');
  if (stat.test(line.key)) return null;
  const match = text.match(/^(\p{Lu}[\p{L}\d'’() -]{0,65})\s*(?:[.:]| [–—])\s*(.+)$/u);
  if (!match) return null;
  const name = match[1].trim();
  if (name.split(' ').length > 8) return null;
  return { name, body: match[2], bullet: text !== line.text };
}

// Algumas tabelas em PDF chegam em duas colunas independentes. Só associa
// nomes e valores se a quantidade e a posição das linhas forem compatíveis.
export function extractEquipmentTables(lines) {
  const entries = [];
  const remaining = [];
  for (let i=0; i<lines.length; i++) {
    const line = lines[i];
    if (/^tabela\b.*(?:equipamentos|itens|armas)/.test(line.key) && lines[i+1]?.key === 'nome') {
      const names = [];
      let cursor = i+2;
      while (cursor < lines.length && !/^categoria espacos?$/.test(lines[cursor].key)) {
        const row = lines[cursor++];
        if (!entrySection(row.key) && !/^\d+$/.test(row.key)) names.push(row);
      }
      const values = [];
      if (cursor < lines.length) {
        cursor++;
        while (cursor < lines.length) {
          const value = lines[cursor].text.match(/^(0|I{1,3}|IV|[1-4])\s+(\d+(?:[,.]\d+)?)$/i);
          if (!value) break;
          values.push({ y: lines[cursor++].y, stats: 'Categoria '+value[1]+' · Espaços '+value[2] });
        }
      }
      if (names.length && names.length === values.length &&
          names.every((name,j) => name.y == null || Math.abs(name.y-values[j].y) < .009)) {
        if (/^\d+$/.test(remaining[remaining.length-1]?.text)) remaining.pop();
        names.forEach((row,j) => entries.push({ ...row, stats: values[j].stats,
          category: line.key.includes('armas') ? 'Armas' : 'Itens' }));
        i = cursor-1;
        continue;
      }
    }
    remaining.push(line);
  }
  return { remaining, entries };
}

export function combineEquipment(items, entries, norm, defaults) {
  if (!entries.length) return items;
  const used = new Set();
  const combined = items.flatMap(item => {
    const key = norm(item.titulo);
    const matches = entries.filter(row => row.key === key || row.key.startsWith(key+', '));
    if (!matches.length) return item;
    return matches.map(row => {
      used.add(row);
      return { ...item, titulo: item.titulo+row.text.slice(key.length), texto: row.stats+'\n'+item.texto };
    });
  });
  for (const row of entries) {
    if (!used.has(row)) combined.push({ categoria: row.category, ...defaults, titulo: row.text, texto: row.stats, pagina: row.pagina });
  }
  return combined;
}
