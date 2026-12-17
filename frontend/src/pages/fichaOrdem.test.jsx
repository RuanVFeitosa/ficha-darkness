import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import FichaOrdem from './fichaOrdem';
import { compressProfileImage } from '../services/imageCompression';
import { newOrdemSheet, readOrdemSheets, rituals, rollOrdemDamage, rollOrdemTest, STORAGE_KEY, writeOrdemSheets } from '../services/ordemSheet';
import { buscarCampanhaPorCodigo, listarCampanhasDaFicha, vincularFicha } from '../services/mesaApi';

beforeEach(() => {
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  listarCampanhasDaFicha.mockResolvedValue([]);
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});
jest.mock('../services/imageCompression', () => ({ compressProfileImage: jest.fn() }));
jest.mock('../services/mesaApi', () => ({ buscarCampanhaPorCodigo: jest.fn(), listarCampanhasDaFicha: jest.fn(), vincularFicha: jest.fn() }));

test('volta ao catálogo da Agatha após firmar uma conexão iniciada na sala dela', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), nome: 'Lia', nex: 50, horrorRules: { experience: true } }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Sala da Agatha' }));
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Catálogos da Agatha' }))
    .getByRole('button', { name: 'Poderes Paranormais' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher elemento de afinidade' }));
  fireEvent.click(within(screen.getByRole('group', { name: 'Elemento do Outro Lado' })).getByRole('button', { name: 'Energia' }));
  fireEvent.click(screen.getByRole('button', { name: 'Firmar conexão' }));
  expect(within(screen.getByRole('navigation', { name: 'Catálogos da Agatha' }))
    .getByRole('button', { name: 'Poderes Paranormais' })).toHaveAttribute('aria-pressed', 'true');
  expect(readOrdemSheets()[0]).toMatchObject({ afinidade: 'Energia', afinidadeAtiva: false });
});

test('Agatha registra um poder paranormal por marco de NEX do suplemento', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), nome: 'Lia', nex: 24, level: 1, horrorRules: { experience: true } }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Sala da Agatha' }));
  const ritual = within(screen.getByRole('region', { name: 'Transcender pelo NEX' }));
  expect(ritual.getByText('O próximo ritual de conexão abre em NEX 25%.')).toBeInTheDocument();
  fireEvent.click(ritual.getByText('Subir de NEX'));
  fireEvent.click(ritual.getByRole('button', { name: 'Moderada +1%' }));
  fireEvent.click(ritual.getByRole('button', { name: 'Escolher poder no catálogo' }));
  fireEvent.click(screen.getByText('Sangue de Ferro'));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher Sangue de Ferro' }));
  expect(screen.getByText('O próximo ritual de conexão abre em NEX 35%.')).toBeInTheDocument();
  expect(readOrdemSheets()[0]).toMatchObject({
    nex: 25, level: 1, nexTranscendence: [25],
    abilities: [expect.objectContaining({ name: 'Sangue de Ferro', transcendenceNex: 25 })],
  });
});

test.each([
  ['Durão', 'Pancada Forte', 24],
  ['Esperto', 'Entendido', 18],
  ['Esotérico', 'Iniciado', 18],
])('Sala de Operações evolui %s até o estágio 5 sem duplicar habilidades', (trail, fourth, pv) => {
  const agent = { ...newOrdemSheet(), classe: 'Sobrevivente', nex: 0, level: 1,
    horrorRules: { determination: true, experience: trail !== 'Durão' },
    skills: { Atletismo: { rank: 5 } }, abilities: [{ name: 'Empenho', id: 'old' }] };
  agent.resources.pv = { current: 8, max: 10, temp: 1 };
  writeOrdemSheets([agent]);
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Sala de Operações' }));
  const advance = stage => fireEvent.click(screen.getByRole('button', { name: 'Avançar para o estágio ' + stage }));
  fireEvent.click(within(screen.getByRole('group', { name: 'Trilhas de Sobrevivente' })).getByText(trail));
  const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  if (trail === 'Esperto') choose('Treinar perícia', 'Acrobacia');
  advance(2);
  expect(readOrdemSheets()[0].abilities.map(entry => entry.name)).toEqual(['Empenho', trail]);
  choose('Aumentar atributo em +1', trail === 'Esperto' ? 'INT' : 'PRE');
  if (trail === 'Esperto') choose('Treinar perícia', 'Investigação');
  advance(3);
  if (trail === 'Esperto') {
    choose('Entendido · primeira perícia', 'Atletismo');
    choose('Entendido · segunda perícia', 'Acrobacia');
  }
  if (trail === 'Esotérico') choose('Ritual de 1º círculo', 'Esfolar');
  advance(4);
  advance(5);
  expect(screen.getByText('Estágio máximo alcançado.')).toBeInTheDocument();
  unmount();
  render(<FichaOrdem />);
  const saved = readOrdemSheets()[0];
  const pd = trail === 'Esperto' ? 13 : 14;
  expect(saved).toMatchObject({ survivorStage: 5, trilha: trail, nex: 0, level: 1, limitePe: 1,
    resources: { pv: { current: pv - 2, max: pv, temp: 1 }, pd: { current: pd, max: pd } } });
  expect(saved.abilities.map(entry => entry.name)).toEqual(['Empenho', trail, 'Aumento de Atributo', fourth, 'Cicatrizado']);
  if (trail === 'Esotérico') expect(saved.rituals).toContain('Esfolar');
  if (trail === 'Esperto') expect(saved.skills).toMatchObject({ Acrobacia: { rank: 5 }, Investigação: { rank: 5 } });
});

test('Sobrevivente com NEX zero recebe PD por estágio sem consumir SAN e PE', () => {
  const agent = { ...newOrdemSheet(), classe: 'Sobrevivente', nex: 0 };
  agent.resources.san = { current: 3, max: 5, temp: 0 };
  agent.resources.pe = { current: 3, max: 3, temp: 0 };
  writeOrdemSheets([agent]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByText('Sobrevivendo ao Horror'));
  const toggle = screen.getByRole('switch', { name: 'Jogando sem Sanidade' });
  fireEvent.click(toggle);
  expect(screen.getByLabelText('Máx. PD')).toHaveValue(5);
  const current = screen.getByLabelText('Valor atual de Determinação');
  fireEvent.change(current, { target: { value: '0' } });
  fireEvent.blur(current);
  fireEvent.click(toggle);
  fireEvent.click(toggle);
  expect(screen.getByLabelText('Valor atual de Determinação')).toHaveValue(0);
  fireEvent.click(screen.getByRole('button', { name: 'Modo de edição' }));
  fireEvent.change(screen.getByLabelText('Estágio'), { target: { value: '2' } });
  expect(readOrdemSheets()[0].resources).toMatchObject({
    pd: { max: 7, current: 2 }, san: agent.resources.san, pe: agent.resources.pe,
  });
});

test('recupera PD 0/0 em ficha com Empenho e título personalizado no NEX zero', () => {
  const agent = { ...newOrdemSheet(), classe: 'Título', nex: 0, level: 1,
    abilities: [{ name: 'Empenho' }], horrorRules: { experience: true, determination: true } };
  agent.resources.pd = { max: 0, current: 0, temp: 1 };
  writeOrdemSheets([agent]);
  render(<FichaOrdem />);
  expect(screen.getByLabelText('Máx. PD')).toHaveValue(5);
  expect(readOrdemSheets()[0].resources.pd).toEqual({ max: 5, current: 5, temp: 1 });
});

test('salva as regras de horror, separa nível de NEX e avança Determinação', () => {
  const agent = { ...newOrdemSheet(), nome: 'Lia', classe: 'Ocultista', nex: 5 };
  writeOrdemSheets([agent]);
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByText('Sobrevivendo ao Horror'));
  fireEvent.click(screen.getByRole('switch', { name: 'NEX & Experiência' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Jogando sem Sanidade' }));
  expect(screen.getByRole('group', { name: 'Determinação' })).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Sanidade' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sala de Operações' }));
  expect(screen.getByRole('heading', { name: 'Sala de Operações' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Avançar para o nível 2' }));
  expect(readOrdemSheets()[0]).toMatchObject({
    nex: 5, level: 2, resources: { pd: { current: 17, max: 17 }, san: agent.resources.san, pe: agent.resources.pe },
  });
  unmount();
  render(<FichaOrdem />);
  fireEvent.click(screen.getByText('Sobrevivendo ao Horror'));
  expect(screen.getByRole('switch', { name: 'NEX & Experiência' })).toBeChecked();
  fireEvent.click(screen.getByRole('switch', { name: 'Jogando sem Sanidade' }));
  expect(screen.getByRole('group', { name: 'Sanidade' })).toBeInTheDocument();
});

test('salva o poder de classe mesmo se a ficha em JSON ultrapassar a cota', () => {
  const agent = { ...newOrdemSheet(), nome: 'Lia', classe: 'Ocultista', nex: 15, notes: 'Anotações da missão. '.repeat(100) };
  writeOrdemSheets([agent]);
  const setItem = Storage.prototype.setItem;
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === STORAGE_KEY && value.length > 2000) throw new DOMException('Cota excedida', 'QuotaExceededError');
    return setItem.call(this, key, value);
  });
  try {
    const { unmount } = render(<FichaOrdem />);
    fireEvent.click(screen.getByRole('button', { name: 'Transcendência' }));
    fireEvent.click(screen.getByRole('button', { name: 'Camuflar Ocultismo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aprender', exact: true }));
    expect(screen.queryByText('O navegador não salvou as alterações.')).not.toBeInTheDocument();
    expect(readOrdemSheets()[0]).toMatchObject({ notes: agent.notes, abilities: [
      expect.objectContaining({ name: 'Camuflar Ocultismo', progressionLevel: 15 }),
    ] });
    unmount();
    render(<FichaOrdem />);
    fireEvent.click(screen.getByRole('button', { name: 'Habilidades' }));
    expect(screen.getByRole('button', { name: 'Camuflar Ocultismo' })).toBeInTheDocument();
  } finally {
    write.mockRestore();
  }
});

test('desbloqueia a conexão elemental em NEX 50% e salva a afinidade ao transcender', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), nome: 'Lia', classe: 'Combatente', nex: 45 }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Transcendência' }));
  expect(screen.queryByRole('group', { name: 'Elemento do Outro Lado' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Avançar para 50%' }));
  expect(screen.queryByRole('button', { name: 'Avançar para 55%' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Poderes de classe' })).not.toBeInTheDocument();
  const elements = screen.getByRole('group', { name: 'Elemento do Outro Lado' });
  expect(within(elements).getAllByRole('button')).toHaveLength(4);
  fireEvent.click(within(elements).getByRole('button', { name: 'Sangue' }));
  expect(screen.queryByRole('region', { name: 'Avanço e trilha' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Firmar conexão' }));
  expect(screen.getByRole('button', { name: 'Avançar para 55%' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Poderes de classe' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Sangue' })).toBeInTheDocument();
  expect(screen.getByText('+2d20 contra efeitos de Sangue e −2d20 contra efeitos de Morte.')).toBeInTheDocument();
  expect(readOrdemSheets()[0]).toMatchObject({ nex: 50, afinidade: 'Sangue', afinidadeAtiva: false });
  fireEvent.click(screen.getByRole('button', { name: 'Transcender e ativar afinidade' }));
  expect(readOrdemSheets()[0]).toMatchObject({ afinidade: 'Sangue', afinidadeAtiva: true });
});

test('combina dados do inventário com a rolagem própria do ataque e preserva o item', () => {
  const item = { id: 'i', name: 'Eco', catalogKey: 'Eco', detail: 'Categoria II · Dano 1d4 · Crítico x3 · Espaços 1' };
  writeOrdemSheets([{ ...newOrdemSheet(), inventory: [item],
    attacks: [{ id: 'a', name: 'Eco', catalogKey: 'Eco', skill: 'Luta', detail: '2d6+3' }] }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  const summary = screen.getByText('Eco').closest('summary');
  expect(summary).toHaveTextContent('Perícia Luta');
  expect(summary).toHaveTextContent('Dano 2d6+3');
  expect(summary).toHaveTextContent('Crítico x3');
  expect(summary).toHaveTextContent('Categoria II');
  fireEvent.click(summary);
  fireEvent.click(screen.getByRole('button', { name: 'Atacar' }));
  expect(screen.getByLabelText('Dados rolados').children).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Rolar dano' }));
  expect(screen.getByLabelText('Dados rolados').children).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Remover Eco' }));
  expect(readOrdemSheets()[0]).toMatchObject({ attacks: [], inventory: [item] });
});

test('mostra os atributos de itens do catálogo e personalizados no cartão fechado', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), inventory: [
    { id: 'a', name: 'Eco', detail: 'Categoria III · Dano 2d10 · Crítico 19/x3 · Alcance Longo · Espaços 2' },
    { id: 'b', name: 'Relíquia', type: 'arma', damage: '1d8', critical: 20, multiplier: 3, range: '—', spaces: 0 },
  ] }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Inventário' }));
  const card = screen.getByText('Eco').closest('summary');
  expect(card).toHaveTextContent('Dano 2d10');
  expect(card).toHaveTextContent('Crítico 19/x3');
  expect(card).toHaveTextContent('Alcance Longo');
  expect(card).toHaveTextContent('Categoria III');
  const custom = screen.getByText('Relíquia').closest('summary');
  expect(custom).toHaveTextContent('Crítico x3');
  expect(custom).toHaveTextContent('Espaço 0');
  expect(custom).not.toHaveTextContent('Alcance');
  fireEvent.click(custom);
  expect(custom.parentElement).toHaveAttribute('open');
});

test('cria e edita itens tipados e contabiliza a carga do inventário', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), nome: 'Lia',
    inventory: [{ id: 'antigo', name: 'Lanterna', quantity: 1, detail: 'Categoria I · Espaços 1' }] }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Inventário' }));
  const newItems = screen.getByRole('group', { name: 'Criar item' });
  for (const [type, field] of [['Arma', 'Dano'], ['Munição', 'Espaços'], ['Proteção', 'Defesa'],
    ['Geral', 'Tag'], ['Item amaldiçoado', 'Elemento']]) {
    fireEvent.click(within(newItems).getByRole('button', { name: type }));
    const modal = within(screen.getByRole('dialog'));
    expect(modal.getByLabelText(field, { exact: true })).toBeInTheDocument();
    fireEvent.click(modal.getByRole('button', { name: 'Cancelar' }));
  }
  fireEvent.click(within(newItems).getByRole('button', { name: 'Proteção' }));
  let modal = within(screen.getByRole('dialog'));
  fireEvent.change(modal.getByLabelText('Nome'), { target: { value: 'Colete' } });
  fireEvent.change(modal.getByLabelText('Espaços'), { target: { value: '2' } });
  fireEvent.change(modal.getByLabelText('Categoria'), { target: { value: 'II' } });
  fireEvent.click(modal.getByRole('button', { name: 'Adicionar', exact: true }));
  expect(screen.getByText('3 / 5')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Colete'));
  fireEvent.click(screen.getByRole('button', { name: 'Editar Colete' }));
  modal = within(screen.getByRole('dialog'));
  fireEvent.change(modal.getByLabelText('Quantidade'), { target: { value: '2' } });
  fireEvent.click(modal.getByRole('button', { name: 'Salvar' }));
  expect(screen.getByText('5 / 5')).toBeInTheDocument();
  expect(readOrdemSheets()[0].inventory).toEqual([
    expect.objectContaining({ id: 'antigo' }),
    expect.objectContaining({ type: 'protecao', name: 'Colete', category: 'II', quantity: 2, spaces: 2 }),
  ]);
});

test('a mesa abre somente o agente solicitado e oculta a navegação externa da ficha', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), id: 'lia', nome: 'Lia' }, { ...newOrdemSheet(), id: 'rui', nome: 'Rui' }]);
  window.history.replaceState({}, '', '/?ordem=1&agente=rui&embed=mesa');
  const { rerender } = render(<FichaOrdem />);
  expect(screen.getByRole('heading', { name: 'Rui' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Selecionar agente')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Modo de edição' })).toBeInTheDocument();

  window.history.replaceState({}, '', '/?ordem=1&agente=ausente&embed=mesa');
  rerender(<FichaOrdem />);
  expect(screen.getByRole('heading', { name: 'Ficha indisponível neste navegador' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Lia' })).not.toBeInTheDocument();
});

test('lista apenas mesas de Ordem do agente selecionado e permite voltar sem vincular novamente', async () => {
  writeOrdemSheets([{ ...newOrdemSheet(), id: 'lia', nome: 'Lia' }, { ...newOrdemSheet(), id: 'rui', nome: 'Rui' }]);
  listarCampanhasDaFicha.mockResolvedValueOnce([
    { sistema: 'ordem', codigo: 'NEVOA1', nome: 'A névoa' },
    { sistema: 'espiral', codigo: 'DARK26', nome: 'Outra mesa' },
  ]);
  render(<FichaOrdem />);
  expect(listarCampanhasDaFicha).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Selecionar agente'), { target: { value: 'rui' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tabletop 2D' }));
  const modal = within(screen.getByRole('dialog', { name: 'Jogar como Rui' }));
  expect(await modal.findByRole('link', { name: /A névoa/ })).toHaveAttribute('href',
    '/?campanha=NEVOA1&sistema=ordem&papel=jogador&vinculo=ordem%3Arui');
  expect(listarCampanhasDaFicha).toHaveBeenCalledWith('ordem:rui', { resumo: true });
  expect(modal.queryByText('Outra mesa')).toBeNull();
  expect(vincularFicha).not.toHaveBeenCalled();
});

test('aceita convite mesmo sem a lista e impede vínculo de outro sistema', async () => {
  window.history.replaceState({}, '', '/?ordem=1&mesa=TEST35');
  listarCampanhasDaFicha.mockRejectedValueOnce(new Error('offline'));
  buscarCampanhaPorCodigo.mockResolvedValueOnce({ sistema: 'absoluto' });
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Tabletop 2D' }));
  const modal = within(screen.getByRole('dialog'));
  expect(await modal.findByText(/Não foi possível listar/)).toHaveAttribute('role', 'status');
  const input = modal.getByLabelText('Código ou link de convite');
  expect(input).toHaveValue('TEST35');
  fireEvent.change(input, { target: { value: 'https://example.org/?conviteCampanha=abc987' } });
  fireEvent.click(modal.getByRole('button', { name: 'Entrar' }));
  expect(await modal.findByRole('alert')).toHaveTextContent('outro sistema');
  expect(buscarCampanhaPorCodigo).toHaveBeenCalledWith('ABC987');
  expect(vincularFicha).not.toHaveBeenCalled();
});

test('vincula o agente pelo código informado e exibe falhas de vínculo na ficha', async () => {
  const agent = { ...newOrdemSheet(), nome: 'Lia' };
  writeOrdemSheets([agent]);
  buscarCampanhaPorCodigo.mockResolvedValue({ id: 'mesa-ordem', sistema: 'ordem' });
  vincularFicha.mockRejectedValueOnce(new Error('Falha ao salvar vínculo.'));
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Tabletop 2D' }));
  fireEvent.change(screen.getByLabelText('Código ou link de convite'), { target: { value: ' test35 ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Falha ao salvar vínculo.');
  expect(buscarCampanhaPorCodigo).toHaveBeenCalledWith('TEST35');
  expect(vincularFicha).toHaveBeenCalledWith('mesa-ordem', `ordem:${agent.id}`, { nome: 'Lia' });
});

test('salva o tema da Ordem e restaura o visual padrão', () => {
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Personalização' }));
  fireEvent.click(screen.getByRole('button', { name: 'Energia', exact: true }));
  expect(readOrdemSheets()[0].theme.id).toBe('elemento-energia');
  fireEvent.click(screen.getByRole('button', { name: 'Temas LGBTQIA+' }));
  fireEvent.click(screen.getByRole('button', { name: 'Transgênero' }));
  expect(readOrdemSheets()[0].theme.id).toBe('trans');
  fireEvent.change(screen.getByLabelText('Faixa 1'), { target: { value: '#8844aa' } });
  expect(readOrdemSheets()[0].theme).toMatchObject({ id: 'custom' });
  unmount();

  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Personalização' }));
  expect(screen.getByLabelText('Faixa 1')).toHaveValue('#8844aa');
  fireEvent.click(screen.getByRole('button', { name: 'Restaurar padrão' }));
  expect(readOrdemSheets()[0].theme.id).toBeNull();
});

test('pega armas na Ivete e escolhe uma trilha ao avançar na Sala de Transcendência', () => {
  const agent = newOrdemSheet();
  writeOrdemSheets([{ ...agent, classe: 'Combatente' }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Loja da Ivete' }));
  fireEvent.change(screen.getByLabelText('Buscar equipamento'), { target: { value: 'pistola' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pistola', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Pegar Pistola', exact: true }));
  expect(readOrdemSheets()[0].inventory).toEqual([expect.objectContaining({ name: 'Pistola', quantity: 1 })]);
  expect(readOrdemSheets()[0].attacks).toEqual([expect.objectContaining({ name: 'Pistola', detail: '1d12', skill: 'Pontaria' })]);
  fireEvent.click(screen.getByRole('button', { name: /Todas as salas/ }));
  fireEvent.click(screen.getByRole('button', { name: /Sala de Transcendência/ }));
  expect(screen.queryByLabelText('Trilha de classe')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Avançar para 10%' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher trilha' }));
  fireEvent.click(screen.getByRole('button', { name: 'Aniquilador' }));
  expect(readOrdemSheets()[0]).toMatchObject({ nex: 10, limitePe: 2, trilha: 'Aniquilador' });
  expect(readOrdemSheets()[0].abilities).toEqual([expect.objectContaining({ name: 'A Favorita' })]);
});

test('filtra poderes por tag e busca sem acentos na descrição', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), abilities: [
    { id: 'a', name: 'Eco', tag: 'Técnicas', detail: 'Ação livre' },
    { id: 'b', name: 'Foco', tag: 'tecnicas', detail: 'Reação' },
    { id: 'c', name: 'Sorte', tag: 'Origem' },
  ] }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades' }));
  const powers = within(screen.getByRole('region', { name: 'Habilidades adquiridas' }));
  fireEvent.click(powers.getByRole('button', { name: 'Técnicas' }));
  expect(powers.queryByText('Sorte')).not.toBeInTheDocument();
  expect(powers.getByText('Foco')).toBeInTheDocument();
  fireEvent.change(powers.getByLabelText('Buscar poderes'), { target: { value: 'acao livre' } });
  expect(powers.getByText('Eco')).toBeInTheDocument();
  expect(powers.queryByText('Foco')).not.toBeInTheDocument();
});

test('restaura durações e encerra apenas condições com prazo vencido', () => {
  const { unmount } = render(<FichaOrdem />);
  expect(screen.queryByRole('region', { name: 'Gerenciador de condições' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  fireEvent.click(screen.getByRole('button', { name: 'Condições' }));
  const manager = within(screen.getByRole('region', { name: 'Gerenciador de condições' }));

  fireEvent.click(manager.getByRole('button', { name: 'Cego' }));
  fireEvent.change(manager.getByLabelText('Buscar condições'), { target: { value: 'vulneravel' } });
  fireEvent.click(manager.getByRole('button', { name: 'Vulnerável' }));
  expect(manager.getByText(/sofre –2 na Defesa/)).toBeInTheDocument();
  fireEvent.change(manager.getByLabelText('Rodadas de Vulnerável'), { target: { value: '2' } });
  const title = manager.getByRole('heading', { name: 'Vulnerável' });
  fireEvent.click(title);
  expect(title.closest('details')).not.toHaveAttribute('open');
  expect(manager.getByRole('heading', { name: 'Cego' }).closest('details')).toHaveAttribute('open');
  fireEvent.click(manager.getByText('Avançar rodada'));
  expect(title.closest('details')).not.toHaveAttribute('open');
  fireEvent.click(title);
  expect(manager.getByLabelText('Rodadas de Vulnerável')).toHaveValue(1);
  unmount();
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  fireEvent.click(screen.getByRole('button', { name: 'Condições' }));
  expect(screen.getByLabelText('Rodadas de Vulnerável')).toHaveValue(1);
  fireEvent.click(screen.getByText('Avançar rodada'));
  expect(screen.queryByLabelText('Rodadas de Vulnerável')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Rodadas de Cego')).toBeInTheDocument();
});

test('agrupa poderes por tag e guarda turnos entre ocorrências na mesma cena', () => {
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Sala da Agatha' }));
  fireEvent.click(screen.getByRole('button', { name: 'Poderes Paranormais', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Energia', exact: true }));
  expect(screen.queryByText('Anatomia Insana', { exact: true })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Buscar no catálogo'), { target: { value: 'afortunado' } });
  fireEvent.click(screen.getByText('Afortunado', { exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar Afortunado' }));
  expect(screen.queryByRole('button', { name: 'Adicionar Afortunado' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Voltar à ficha/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades' }));
  expect(within(screen.getByRole('region', { name: 'Habilidades adquiridas' })).getByText('Afortunado')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Novo poder'));
  fireEvent.change(screen.getByLabelText('Poder'), { target: { value: 'Poder de teste' } });
  fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Primeira linha\nSegunda linha' } });
  fireEvent.change(screen.getByLabelText('Tag'), { target: { value: 'Talentos de campo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar poder' }));
  expect(screen.getByRole('heading', { name: 'Talentos de campo' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Poder de teste' }));
  fireEvent.click(screen.getByText('Gerenciar habilidade'));
  fireEvent.change(screen.getByLabelText('Tag de Poder de teste'), { target: { value: 'Técnicas' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar tag' }));
  expect(readOrdemSheets()[0].abilities).toContainEqual(expect.objectContaining({
    tag: 'Técnicas', detail: 'Primeira linha\nSegunda linha',
  }));

  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  fireEvent.click(screen.getByRole('button', { name: 'Condições' }));
  const manager = within(screen.getByRole('region', { name: 'Gerenciador de condições' }));

  const dying = manager.getByRole('button', { name: 'Morrendo' });
  fireEvent.click(dying);
  expect(dying).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Trocar foto de perfil' }).querySelector('.os-portrait-condition-layer.estado-critico')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Modo de edição' }));
  fireEvent.change(screen.getByLabelText('Máx. PV'), { target: { value: '10' } });
  fireEvent.blur(screen.getByLabelText('Máx. PV'));
  fireEvent.change(screen.getByLabelText('Máx. SAN'), { target: { value: '10' } });
  fireEvent.blur(screen.getByLabelText('Máx. SAN'));
  fireEvent.click(screen.getByRole('button', { name: 'Morrendo: 1 de 3 turnos' }));
  expect(screen.getByRole('group', { name: 'Turnos em Enlouquecendo: 0/3' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar Pontos de vida' }));
  expect(screen.queryByRole('group', { name: /Turnos em Morrendo/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reduzir Pontos de vida' }));
  fireEvent.click(dying);
  unmount();
  render(<FichaOrdem />);
  expect(screen.getByRole('group', { name: 'Turnos em Morrendo: 1/3' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  fireEvent.click(screen.getByRole('button', { name: 'Condições' }));
  fireEvent.click(screen.getByRole('button', { name: 'Zerar para nova cena' }));
  expect(screen.getByRole('group', { name: 'Turnos em Morrendo: 0/3' })).toBeInTheDocument();
});

test('salva o retrato de um agente novo e recupera a imagem ao reabrir a ficha', async () => {
  compressProfileImage.mockResolvedValueOnce('data:image/png;base64,AA==');
  const { unmount } = render(<FichaOrdem />);
  fireEvent.change(screen.getByLabelText('Arquivo do retrato'), {
    target: { files: [new File(['imagem'], 'retrato.png', { type: 'image/png' })] },
  });
  expect(await screen.findByRole('img', { name: 'Retrato de Novo agente' })).toBeInTheDocument();
  expect(readOrdemSheets()).toHaveLength(1);
  unmount();
  render(<FichaOrdem />);
  expect(await screen.findByRole('img', { name: 'Retrato de Novo agente' })).toHaveAttribute('src', 'data:image/png;base64,AA==');
});

test('aplica o maior dado no teste normal e o menor para atributo zero', () => {
  const results = () => {
    const values = [0.2, 0.65];
    return () => values.shift();
  };
  expect(rollOrdemTest(2, 0, 5, results())).toMatchObject({ dice: [5, 14], chosen: 14, total: 19 });
  expect(rollOrdemTest(0, 0, 5, results())).toMatchObject({ dice: [5, 14], chosen: 5, total: 10 });
  expect(rollOrdemTest(2, -2, 0, () => 0.5).dice).toHaveLength(4);
  expect(rollOrdemDamage('2d6+3', () => 0.5)).toMatchObject({ dice: [4, 4], total: 11 });
});

test('aplica dados extras globais e bônus separados por atributo entre abas', () => {
  render(<FichaOrdem />);
  const modifiers = within(screen.getByRole('group', { name: 'Modificadores de teste' }));
  expect(modifiers.queryByRole('spinbutton')).not.toBeInTheDocument();
  const dice = modifiers.getByRole('button', { name: /Ajustar Dados extras/ });
  fireEvent.click(dice);
  fireEvent.click(modifiers.getByLabelText('Aumentar Dados extras'));
  fireEvent.click(modifiers.getByLabelText('Aumentar Dados extras'));
  fireEvent.keyDown(modifiers.getByLabelText('Dados extras'), { key: 'Escape' });
  expect(dice).toHaveAttribute('aria-expanded', 'false');
  expect(dice).toHaveTextContent(/^$/);
  expect(dice.querySelector('svg')).toBeInTheDocument();
  fireEvent.click(modifiers.getByRole('button', { name: /Ajustar Bônus de Força/ }));
  fireEvent.change(modifiers.getByLabelText('Bônus de Força'), { target: { value: '4' } });
  fireEvent.pointerDown(document.body);
  expect(modifiers.queryByRole('spinbutton')).not.toBeInTheDocument();
  expect(modifiers.getByText('+4')).toBeInTheDocument();
  expect(screen.queryByLabelText('Treinamento em Atletismo')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Editar perícias'));
  fireEvent.change(screen.getByLabelText('Treinamento em Atletismo'), { target: { value: '5' } });
  fireEvent.click(screen.getByText('Concluir edição'));
  expect(screen.getByLabelText('Bônus total de Atletismo')).toHaveTextContent('+9');
  expect(screen.getByLabelText('Bônus total de Acrobacia')).not.toHaveTextContent('+4');
  fireEvent.click(screen.getByLabelText('Rolar Força'));
  expect(screen.getByLabelText('Dados rolados').children).toHaveLength(3);
  expect(screen.getByText(/Total · Bônus/)).toHaveTextContent('+4');
  fireEvent.click(screen.getByLabelText('Rolar Atletismo'));
  expect(screen.getByText(/Total · Bônus/)).toHaveTextContent('+9');
  fireEvent.click(modifiers.getByRole('button', { name: /Ajustar Bônus de Agilidade/ }));
  fireEvent.change(modifiers.getByLabelText('Bônus de Agilidade'), { target: { value: '-2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  fireEvent.click(screen.getByRole('button', { name: 'Rolar iniciativa' }));
  expect(screen.getByText(/Total · Bônus/)).toHaveTextContent('-2');
  expect(screen.getByLabelText('Dados rolados').children).toHaveLength(3);
});

test('ajusta recursos por segmento e pelos campos da ficha', () => {
  const agent = newOrdemSheet();
  agent.resources.pv = { current: 2, max: 8, temp: 0 };
  writeOrdemSheets([agent]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Definir Pontos de vida em 6' }));
  const current = screen.getByLabelText('Valor atual de Pontos de vida');
  expect(current).toHaveValue(6);
  fireEvent.change(current, { target: { value: '12' } });
  fireEvent.blur(current);
  expect(current).toHaveValue(8);
  fireEvent.change(screen.getByLabelText('Máx. PV'), { target: { value: '5' } });
  fireEvent.blur(screen.getByLabelText('Máx. PV'));
  fireEvent.change(screen.getByLabelText('Temp. PV'), { target: { value: '3' } });
  fireEvent.blur(screen.getByLabelText('Temp. PV'));
  const segments = screen.getByRole('group', { name: 'Segmentos de Pontos de vida, 3 pontos temporários' });
  expect(segments.querySelectorAll('.os-resource-temp-segment')).toHaveLength(3);
  expect(readOrdemSheets()[0].resources.pv).toEqual({ current: 5, max: 5, temp: 3 });
  expect(current).toHaveValue(8);
  fireEvent.click(screen.getByRole('button', { name: 'Reduzir Pontos de vida' }));
  expect(current).toHaveValue(7);
  expect(readOrdemSheets()[0].resources.pv).toEqual({ current: 5, max: 5, temp: 2 });
});

test('mantém agentes independentes e restaura um ritual selecionado do catálogo', () => {
  expect(rituals.length).toBeGreaterThan(75);
  const { unmount } = render(<FichaOrdem />);
  fireEvent.change(screen.getByLabelText('Equip.'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Outros'), { target: { value: '3' } });
  expect(screen.getByLabelText('Defesa total')).toHaveTextContent('16');
  expect(screen.getByLabelText('Bloqueio')).toHaveTextContent('—');
  fireEvent.click(screen.getByText('Editar perícias'));
  fireEvent.change(screen.getByLabelText('Treinamento em Fortitude'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Treinamento em Reflexos'), { target: { value: '5' } });
  expect(screen.getByLabelText('Bloqueio')).toHaveTextContent('5');
  expect(screen.getByLabelText('Esquiva')).toHaveTextContent('21');
  expect(screen.getByRole('region', { name: 'Perícias', exact: true })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Rituais', exact: true })).toBeInTheDocument();
  expect(screen.queryByLabelText('Nome do agente')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Treinamento em Acrobacia'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Extra em Acrobacia'), { target: { value: '2' } });
  expect(screen.getByLabelText('Bônus total de Acrobacia')).toHaveTextContent('+7');
  expect(readOrdemSheets()[0].skills.Acrobacia).toEqual({ rank: 5, extra: 2 });
  fireEvent.click(screen.getByRole('button', { name: 'Modo de edição' }));
  fireEvent.change(screen.getByLabelText('Nome do agente'), { target: { value: 'Lia' } });
  fireEvent.click(screen.getByRole('button', { name: 'Rituais', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Consultar catálogo' }));
  fireEvent.change(screen.getByLabelText('Buscar ritual'), { target: { value: 'cicatrizacao' } });
  fireEvent.click(screen.getByRole('button', { name: 'Morte', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Círculo II', exact: true }));
  expect(screen.queryByText('Cicatrização', { exact: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Círculo I', exact: true }));
  expect(screen.queryByRole('article', { name: 'Detalhes de Cicatrização' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Cicatrização', { exact: true }));
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Rolar Cicatrização · Discente · 5d8+5 · Cura' }));
    expect(screen.getByLabelText('Resultado da rolagem')).toHaveTextContent('10');
    const result = screen.getByRole('region', { name: 'Rolagem de Ordem' });
    expect(result).toHaveAttribute('data-element', 'morte');
    expect(within(result).getAllByRole('img', { name: 'd8: 1' })).toHaveLength(5);
  } finally {
    random.mockRestore();
  }
  const ritualCard = within(screen.getByRole('article', { name: 'Detalhes de Cicatrização' }));
  expect(ritualCard.getByText('Execução:')).toBeInTheDocument();
  expect(ritualCard.getByText('Discente (+2 PE):')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar à ficha' }));
  fireEvent.click(screen.getByRole('button', { name: /Voltar à ficha/ }));
  expect(screen.getByRole('link', { name: 'Nova ficha' })).toHaveAttribute('href', '/?ordem=1&criar=1');
  writeOrdemSheets([...readOrdemSheets(), newOrdemSheet()]);
  unmount();

  render(<FichaOrdem />);
  expect(screen.getByLabelText('Defesa total')).toHaveTextContent('16');
  expect(screen.getByRole('heading', { name: 'Lia' })).toBeInTheDocument();
  expect(within(screen.getByLabelText('Selecionar agente')).getAllByRole('option')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Rituais', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Sangue', exact: true }));
  expect(screen.queryByText('Cicatrização', { exact: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect(screen.getByText('Cicatrização', { exact: true })).toBeInTheDocument();
});

test('salva contadores em fichas antigas, limita a barra e reinicia pelo valor inicial', () => {
  const agent = newOrdemSheet();
  delete agent.counters;
  writeOrdemSheets([agent, newOrdemSheet()]);
  const openCounters = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Contadores' }));
    return within(screen.getByRole('region', { name: 'Contadores' }));
  };
  const { unmount } = render(<FichaOrdem />);
  let panel = openCounters();
  fireEvent.click(panel.getByText('Novo contador'));
  fireEvent.change(panel.getByLabelText('Nome do contador'), { target: { value: 'Exposição' } });
  fireEvent.change(panel.getByLabelText('Valor inicial'), { target: { value: '3' } });
  fireEvent.change(panel.getByLabelText('Passo'), { target: { value: '8' } });
  fireEvent.click(panel.getByText('Criar contador'));
  fireEvent.click(panel.getByLabelText('Aumentar Exposição'));
  expect(panel.getByRole('progressbar')).toHaveValue(10);
  expect(panel.getByLabelText('Aumentar Exposição')).toBeDisabled();
  expect(readOrdemSheets()[1].counters).toEqual([]);
  unmount();
  render(<FichaOrdem />);
  panel = openCounters();
  expect(panel.getByRole('progressbar')).toHaveValue(10);
  fireEvent.click(panel.getByLabelText('Reiniciar Exposição'));
  expect(panel.getByRole('progressbar')).toHaveValue(3);
  fireEvent.click(panel.getByLabelText('Editar Exposição'));
  fireEvent.change(panel.getByLabelText('Formato'), { target: { value: 'marks' } });
  fireEvent.click(panel.getByText('Salvar alterações'));
  fireEvent.click(panel.getByLabelText('Exposição · 4 de 5'));
  expect(panel.getByLabelText('Valor de Exposição')).toHaveTextContent('4 / 5');
  fireEvent.click(panel.getByLabelText('Editar Exposição'));
  fireEvent.click(panel.getByText('Excluir'));
  fireEvent.click(panel.getByText('Confirmar exclusão'));
  expect(readOrdemSheets()[0].counters).toEqual([]);
});

test('permite um contador numérico negativo sem teto e com cor personalizada', () => {
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Combate' }));
  fireEvent.click(screen.getByRole('button', { name: 'Contadores' }));
  const panel = within(screen.getByRole('region', { name: 'Contadores' }));
  fireEvent.click(panel.getByText('Novo contador'));
  fireEvent.change(panel.getByLabelText('Nome do contador'), { target: { value: 'Saldo' } });
  fireEvent.change(panel.getByLabelText('Formato'), { target: { value: 'number' } });
  fireEvent.change(panel.getByLabelText('Cor do contador'), { target: { value: '#bb3355' } });
  fireEvent.click(panel.getByText('Criar contador'));
  fireEvent.click(panel.getByLabelText('Diminuir Saldo'));
  expect(readOrdemSheets()[0].counters[0]).toMatchObject({ value: -1, max: null, color: '#bb3355' });
});

test('alterna habilidades no painel lateral e salva favoritos por agente', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), abilities: [
    { id: 'a', name: 'Eco', tag: 'Técnicas', detail: 'Ação livre' },
    { id: 'b', name: 'Foco', tag: 'Classe', detail: 'Reação' },
  ] }]);
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades' }));
  fireEvent.click(screen.getByRole('button', { name: 'Eco' }));
  expect(screen.getByLabelText('Detalhes de Eco')).toHaveTextContent('Ação livre');
  fireEvent.click(screen.getByRole('button', { name: 'Foco' }));
  expect(screen.getByLabelText('Detalhes de Foco')).toHaveTextContent('Reação');
  expect(screen.queryByLabelText('Detalhes de Eco')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Eco' }));
  fireEvent.click(screen.getByRole('button', { name: 'Favoritar Eco' }));
  fireEvent.click(screen.getByRole('button', { name: 'Eco' }));
  expect(screen.queryByLabelText('Detalhes de Eco')).not.toBeInTheDocument();
  unmount();
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades' }));
  fireEvent.click(screen.getByRole('button', { name: 'Favoritos' }));
  expect(screen.getByRole('button', { name: 'Eco' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Foco' })).not.toBeInTheDocument();
});

test('salva a lista, a ordem e os nomes das perícias sem perder os bônus', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), skills: { Fortitude: { rank: 5, extra: 2 } } }]);
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByLabelText('Lista'));
  fireEvent.keyDown(screen.getByLabelText('Mover Acrobacia'), { key: 'ArrowDown' });
  fireEvent.click(screen.getByText('Editar perícias'));
  fireEvent.click(screen.getByLabelText('Renomear Fortitude'));
  fireEvent.change(screen.getByLabelText('Nome da perícia'), { target: { value: 'Resistência' } });
  fireEvent.click(screen.getByText('Salvar perícia'));
  expect(screen.getByLabelText('Bônus total de Resistência')).toHaveTextContent('+7');
  fireEvent.click(screen.getByText('Adicionar perícia'));
  fireEvent.change(screen.getByLabelText('Nome da perícia'), { target: { value: 'resistencia' } });
  fireEvent.click(screen.getByText('Salvar perícia'));
  expect(screen.getByText('Já existe uma perícia com esse nome.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Nome da perícia'), { target: { value: 'Alquimia' } });
  fireEvent.change(screen.getByLabelText('Atributo base'), { target: { value: 'INT' } });
  fireEvent.click(screen.getByText('Salvar perícia'));
  fireEvent.change(screen.getByLabelText('Treinamento em Alquimia'), { target: { value: '10' } });
  unmount();
  render(<FichaOrdem />);
  expect(screen.getByLabelText('Lista')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getAllByLabelText(/^Mover /)[0]).toHaveAccessibleName('Mover Adestramento');
  expect(readOrdemSheets()[0].skills.Fortitude.rank).toBe(5);
  expect(screen.getByLabelText('Bônus total de Resistência')).toHaveTextContent('+7');
  fireEvent.click(screen.getByLabelText('Grade'));
  fireEvent.change(screen.getByLabelText('Buscar perícia'), { target: { value: 'alquimia' } });
  fireEvent.click(screen.getByLabelText('Rolar Alquimia'));
  expect(screen.getByText(/Total · Bônus/)).toHaveTextContent('+10');
});

test('filtra trilhas pela classe e reaproveita uma trilha local com progressão', () => {
  const agent = { ...newOrdemSheet(), classe: 'Especialista', nex: 35 };
  writeOrdemSheets([agent]);
  const { unmount } = render(<FichaOrdem />);
  const open = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Modo de edição' }));
    fireEvent.click(screen.getByRole('button', { name: 'Escolher trilha' }));
    return within(screen.getByRole('dialog', { name: 'Escolher trilha' }));
  };
  const picker = open();
  expect(picker.getByText('Atirador de Elite')).toBeInTheDocument();
  expect(picker.queryByText('Aniquilador')).not.toBeInTheDocument();
  fireEvent.click(picker.getByText('Sobrevivendo ao Horror', { selector: 'button' }));
  fireEvent.change(picker.getByLabelText('Buscar trilha'), { target: { value: 'bibliotecario' } });
  expect(picker.getByText('Bibliotecário')).toBeInTheDocument();
  expect(picker.queryByText('Muambeiro')).not.toBeInTheDocument();
  fireEvent.click(picker.getByText('Criar trilha Homebrew'));
  fireEvent.change(picker.getByLabelText('Nome da trilha'), { target: { value: 'Criptógrafo' } });
  fireEvent.click(picker.getByText('Habilidades por marco (opcional)'));
  fireEvent.change(picker.getByLabelText('Habilidade de NEX 10%'), { target: { value: 'Cifra' } });
  fireEvent.change(picker.getByLabelText('Habilidade de NEX 40%'), { target: { value: 'Decodificar' } });
  fireEvent.click(picker.getByText('Salvar e escolher'));
  expect(readOrdemSheets()[0].abilities.map(item => item.name)).toEqual(['Cifra']);
  fireEvent.click(screen.getByRole('button', { name: 'Transcendência' }));
  fireEvent.click(screen.getByRole('button', { name: 'Avançar para 40%' }));
  expect(readOrdemSheets()[0].abilities.map(item => item.name)).toEqual(['Cifra', 'Decodificar']);
  unmount();
  writeOrdemSheets([{ ...agent, id: 'outro', nex: 40 }]);
  render(<FichaOrdem />);
  const other = open();
  fireEvent.click(other.getByText('Homebrew', { selector: 'button' }));
  fireEvent.click(other.getByText('Criptógrafo'));
  expect(readOrdemSheets()[0].abilities.map(item => item.name)).toEqual(['Cifra', 'Decodificar']);
});

test('escolhe uma trilha do suplemento e recebe sua habilidade por nível', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), classe: 'Ocultista', level: 2, horrorRules: { experience: true } }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Modo de edição' }));
  fireEvent.click(screen.getByRole('button', { name: 'Escolher trilha' }));
  const picker = within(screen.getByRole('dialog', { name: 'Escolher trilha' }));
  fireEvent.click(picker.getByRole('button', { name: 'Sobrevivendo ao Horror' }));
  expect(picker.queryByText('Graduado')).not.toBeInTheDocument();
  fireEvent.click(picker.getByText('Exorcista'));
  expect(readOrdemSheets()[0]).toMatchObject({ trilha: 'Exorcista', abilities: [{ name: 'Revelação do Mal', nex: 10 }] });
});

test('completa trilha antiga do suplemento sem duplicar a habilidade personalizada', () => {
  const custom = { id: 'original', name: 'Carteirada', detail: 'Minha versão', favorite: true };
  writeOrdemSheets([{ ...newOrdemSheet(), classe: 'Combatente', trilha: 'Agente Secreto', nex: 35,
    trailDefinition: { classe: 'Combatente', name: 'Agente Secreto', source: 'Sobrevivendo ao Horror', powers: [] },
    abilities: [custom] }]);
  const { unmount } = render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Transcendência' }));
  fireEvent.click(screen.getByRole('button', { name: 'Avançar para 40%' }));
  expect(readOrdemSheets()[0].abilities).toEqual([custom, expect.objectContaining({ name: 'O Sorriso' })]);
  unmount();
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Modo de edição' }));
  fireEvent.change(screen.getByLabelText('NEX (%)'), { target: { value: '99' } });
  expect(readOrdemSheets()[0].abilities.map(item => item.name)).toEqual([
    'Carteirada', 'O Sorriso', 'Método Investigativo', 'Multifacetado',
  ]);
});

test('filtra habilidades e rituais pelos banners de coleção', () => {
  writeOrdemSheets([{ ...newOrdemSheet(), abilities: [
    { id: 'base', name: 'Ataque Especial' },
    { id: 'sah', name: 'Carteirada', source: 'Sobrevivendo ao Horror' },
    { id: 'brew', name: 'Eco', tag: 'Classe', catalogId: 'Homebrew:Combatente:Exemplo:10' },
  ], rituals: [rituals[0].name] }]);
  render(<FichaOrdem />);
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades' }));
  const banners = within(screen.getByRole('group', { name: 'Coleções de habilidades' }));
  for (const [source, name] of [['Livro Base', 'Ataque Especial'], ['Sobrevivendo ao Horror', 'Carteirada'], ['Homebrew', 'Eco']]) {
    fireEvent.click(banners.getByRole('button', { name: source }));
    expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Favoritar /)).toHaveLength(1);
  }
  fireEvent.click(banners.getByRole('button', { name: 'Todas' }));
  expect(screen.getAllByLabelText(/^Favoritar /)).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Rituais' }));
  const filters = within(screen.getByRole('group', { name: 'Coleções de rituais' }));
  fireEvent.click(filters.getByText('Homebrew'));
  expect(screen.queryByText(rituals[0].name)).not.toBeInTheDocument();
  fireEvent.click(filters.getByText('Livro Base'));
  expect(screen.getByText(rituals[0].name)).toBeInTheDocument();
});

test('adiciona conteúdos do suplemento pelas coleções de Ivete e Agatha', () => {
  writeOrdemSheets([newOrdemSheet()]);
  render(<FichaOrdem />);
  function filterSource(label) {
    fireEvent.click(within(screen.getByRole('group', { name: label })).getByRole('button', { name: 'Sobrevivendo ao Horror' }));
  }
  fireEvent.click(screen.getByRole('button', { name: 'Loja da Ivete' }));
  filterSource('Coleções de equipamentos');
  fireEvent.change(screen.getByLabelText('Buscar equipamento'), { target: { value: 'isqueiro' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pegar Isqueiro' }));
  expect(readOrdemSheets()[0].inventory[0]).toMatchObject({ spaces: 0.5, source: 'Sobrevivendo ao Horror' });
  fireEvent.click(screen.getByRole('button', { name: /Voltar à ficha/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Sala da Agatha' }));
  fireEvent.click(screen.getByRole('button', { name: 'Rituais' }));
  filterSource('Coleções de rituais');
  fireEvent.click(screen.getByText('Esfolar'));
  fireEvent.click(screen.getByText('Adicionar à ficha'));
  expect(readOrdemSheets()[0].rituals).toContain('Esfolar');
  fireEvent.click(screen.getByRole('button', { name: 'Poderes Paranormais' }));
  filterSource('Coleções de poderes');
  fireEvent.click(screen.getByText('Poderes gerais'));
  fireEvent.click(screen.getByText('Proativo'));
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar Proativo' }));
  expect(readOrdemSheets()[0].abilities[0]).toMatchObject({ name: 'Proativo', source: 'Sobrevivendo ao Horror' });
});
