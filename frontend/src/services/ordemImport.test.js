import JSZip from 'jszip';
import { convertOrdem, importOrdemData, importOrdemFile } from './ordemImport';

jest.mock('./personagemApi', () => ({ urlApi: path => '/api' + path }));

test('mantém foto embutida em JSON aninhado e no JSON exportado novamente', async () => {
  const portrait = 'data:image/png;base64,iVBORw0KGgo=';
  const { sheet } = await importOrdemData({ personagem: { nome:'Vic', atributos:{for:2}, foto: { url: portrait } } });
  expect(sheet.portrait).toBe(portrait);
  const file = new File([JSON.stringify(sheet)], 'vic.json');
  expect((await importOrdemFile(file)).sheet.portrait).toBe(portrait);
});

test('recupera a imagem do manifesto da Mini Kraken quando o JSON vem sem ZIP', async () => {
  const original = global.fetch;
  const portrait = 'data:image/webp;base64,UklGRg==';
  const src = 'https://cdn.erpg.app/users/u/character/a.webp';
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ portrait }) });
  try {
    const result = await importOrdemData({ sheet: { name:'Vic', attributes:{ AGI:1 }, photo:'esheet://images/a.webp' },
      images: [{path:'images/a.webp', sourceUrls:[src]}] });
    expect(result.sheet.portrait).toBe(portrait);
    expect(global.fetch).toHaveBeenCalledWith('/api/ordem/retrato', expect.objectContaining({body:JSON.stringify({src})}));
  } finally { global.fetch = original; }
});

test('converte campos em português e descarta identificadores externos', () => {
  const { sheet } = convertOrdem({ id: 'antigo', jogadorOrigem: '9999', nome: 'Vic', nex: '30%',
    atributos: { força: 0, agilidade: 3 }, pericias: { luta: { treino: 'Veterano', bonus: 2 } },
    recursos: { vida: { atual: 0, max: 22 } }, inventario: [{ nome: 'Mapa', quantidade: 2 }] });
  expect(sheet.id).not.toBe('antigo');
  expect(sheet.jogadorOrigem).toBeUndefined();
  expect(sheet.attributes).toMatchObject({ FOR: 0, AGI: 3 });
  expect(sheet.skills.Luta).toEqual({ rank: 10, extra: 2 });
  expect(sheet.resources.pv).toMatchObject({ current: 0, max: 22 });
  expect(sheet.inventory[0]).toMatchObject({ name: 'Mapa', quantity: 2 });
  expect(convertOrdem(sheet).sheet.skills).toEqual(sheet.skills);
});

test('lê o ZIP da Mini Kraken e prioriza o seletor de NEX', async () => {
  const zip = new JSZip();
  zip.file('sheet.json', JSON.stringify({ sheet: { name: 'Vic', photo: 'esheet://images/001.webp',
    snapshot: { blockData: {
      a: { hotspots: [{ label: 'FORÇA', value: 3 }] },
      b: { fields: [{ label: 'NEX', valueSelectId: 'n', options: [{ id: 'n', label: '25%' }] }] },
      c: { bars: [{ label: 'NEX', current: 0 }, { label: 'VIDA', current: 2, max: 15 }] },
      d: { trainingLevels: [{ id: 'a' }, { id: 'b' }], skills: [{ name: 'Luta', training: 'b', rank: 0 }] },
    } } } }));
  zip.file('images/001.webp', 'image');
  const file = new File([await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })], 'teste.esheet');
  const { sheet } = await importOrdemFile(file);
  expect(sheet).toMatchObject({ nome: 'Vic', nex: 25, attributes: { FOR: 3 }, skills: { Luta: { rank: 5 } },
    resources: { pv: { current: 2, max: 15 } }, portrait: expect.stringMatching(/^data:image\/webp/) });
});

test('recusa arquivos sem ficha reconhecível', async () => {
  for (const name of ['x.esheet','x.json','x.txt']) {
    await expect(importOrdemFile(new File(['{}'], name))).rejects.toThrow();
  }
});
