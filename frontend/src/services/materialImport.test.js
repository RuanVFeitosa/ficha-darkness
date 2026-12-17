import { parseMaterials, categories } from './materialParser';
import { pdfLines } from './materialImport';

const page = (...texts) => texts.map(text => ({ text }));
const parse = pages => parseMaterials(pages, 'Livro.pdf', 'Suplemento');

test('separa descrições, medicamentos e variantes da tabela de equipamentos', () => {
  const items = parse([
    page('EQUIPAMENTOS','GERAIS','Acessórios','Câmera Digital. Grava vídeos.',
      'Itens Operacionais','Balas Não Letais. Munição especial.',
      'Medicamentos. Apresentados no livro.', 'I Calmante. Remove uma condição.', '21'),
    page('Tabela 3: Equipamentos gerais','Nome','Acessórios','Câmera digital',
      'Itens Operacionais','Balas não letais, curtas','Balas não letais, cartucho',
      'Medicamentos','Calmante','22','Categoria Espaço','0 1','0 1','I 1','I 0,5'),
  ]);
  expect(items.map(i => i.titulo)).toEqual(['Câmera Digital','Balas Não Letais, curtas','Balas Não Letais, cartucho','Calmante']);
  expect(items.every(i => i.categoria === 'Itens' && i.pagina === 1)).toBe(true);
  expect(items[2].texto).toBe('Categoria I · Espaços 1\nMunição especial.');
  expect(items[3].texto).toContain('Remove uma condição.');
});

test('mantém as continuações na imagem e separa nomes com marcadores', () => {
  const items = parse([page('Acessórios','LANTERNA. Ilumina a','área por uma cena.',
    'Explosivos','GRANADA DE LUZ. Cega o alvo.', '* SINALIZADOR. Emite luz.')]);
  expect(items.map(i => i.titulo)).toEqual(['LANTERNA','GRANADA DE LUZ','SINALIZADOR']);
  expect(items[0].texto).toBe('Ilumina a\nárea por uma cena.');
});

test('separa armas por nome sem transformar os atributos em cards', () => {
  const items = parse([page('Armas simples','Faca','Dano: 1d4','Crítico: 19','Bastão','Dano: 1d6')]);
  expect(items.map(i => i.titulo)).toEqual(['Faca','Bastão']);
});

test('reconhece itens e armas no mesmo suplemento', () => {
  const items = parse([page('Item: Lanterna','Espaços 1','Arma: Machete','Dano 1d6')]);
  expect(items.map(i => [i.categoria,i.titulo])).toEqual([['Itens','Lanterna'],['Armas','Machete']]);
});

test('separa as seis categorias e preserva fonte e página inicial', () => {
  const items = parse([
    page('ORIGENS','Guia','Perícias treinadas: Sobrevivência.', 'CLASSES','Andarilho','Pontos de vida iniciais: 12'),
    page('Poderes de classe','Rastro. Siga o alvo.', 'RITUAIS','Luz','ENERGIA 1','Execução: livre'),
    page('Alcance: curto', 'Habilidades de Andarilho','Salto. Salte dois metros.', 'Guardião VD 80','Defesa 20'),
  ]);
  expect(items.map(i => i.categoria)).toEqual(categories.slice(0,6));
  expect(items[3]).toMatchObject({ titulo:'Luz', pagina:2, fonte:'Livro.pdf', texto:'ENERGIA 1\nExecução: livre\nAlcance: curto' });
});

test('preserva a ordem das colunas do PDF e separa rituais sem faixa de elemento', () => {
  const span = (str, x, y) => ({ str, transform: [0,0,0,0,x,y], height: 12, width: 140 });
  const lines = pdfLines([
    span('Eco',50,10), span('Canto',499.9999,30),
    span('Execução: livre',50,30), span('Execução: padrão',499.9999,50),
    span('Alvo: você',50,50), span('Alcance: curto',499.9999,70),
    span('Duração: cena',499.9999,10),
  ], { width:1000,height:1000,convertToViewportPoint:(x,y)=>[x,y] });
  const items = parse([lines]);
  expect(items.map(i => i.titulo)).toEqual(['Eco','Canto']);
  expect(items[0].texto).toContain('Duração: cena');
});

test('agrupa habilidades pouco legíveis junto da classe sem inventar títulos', () => {
  const lines = page('Uma descrição.', 'HABILIDADES','DE VIAJANTE','texto ruidoso em NEX 20%', 'Efeito. Mais texto');
  lines[3].confidence = 33;
  expect(parse([lines]).map(i => i.titulo)).toEqual(['Viajante','Habilidades de Viajante']);
});

test('conteúdo sem marcações pode receber categoria manual', () => {
  const pages = [page('Regra livre','Uma descrição.')];
  expect(parse(pages)[0].categoria).toBe('Outros');
  expect(parseMaterials(pages,'regra.png','Homebrew','Poderes')[0].categoria).toBe('Poderes');
});
