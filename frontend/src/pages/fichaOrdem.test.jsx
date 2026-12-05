import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import FichaOrdem from './fichaOrdem';
import { compressProfileImage } from '../services/imageCompression';
import { newOrdemSheet, readOrdemSheets, rituals, rollOrdemDamage, rollOrdemTest, STORAGE_KEY, writeOrdemSheets } from '../services/ordemSheet';
import { buscarCampanhaPorCodigo, vincularFicha } from '../services/mesaApi';

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});
jest.mock('../services/imageCompression', () => ({ compressProfileImage: jest.fn() }));
jest.mock('../services/mesaApi', () => ({ buscarCampanhaPorCodigo: jest.fn(), vincularFicha: jest.fn() }));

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

test('vincula o agente pelo código informado e exibe falhas de vínculo na ficha', async () => {
  const agent = { ...newOrdemSheet(), nome: 'Lia' };
  writeOrdemSheets([agent]);
  buscarCampanhaPorCodigo.mockResolvedValue({ id: 'mesa-ordem', sistema: 'ordem' });
  vincularFicha.mockRejectedValueOnce(new Error('Falha ao salvar vínculo.'));
  render(<FichaOrdem />);
  fireEvent.change(screen.getByLabelText('Código da campanha'), { target: { value: ' test35 ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tabletop 2D' }));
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
  fireEvent.change(screen.getByLabelText('Trilha de classe'), { target: { value: 'Aniquilador' } });
  expect(readOrdemSheets()[0]).toMatchObject({ nex: 10, limitePe: 2, trilha: 'Aniquilador' });
  expect(readOrdemSheets()[0].abilities).toEqual([expect.objectContaining({ name: 'A Favorita' })]);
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
  fireEvent.click(screen.getByText('Adicionar poder personalizado'));
  fireEvent.change(screen.getByLabelText('Poder'), { target: { value: 'Poder de teste' } });
  fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Primeira linha\nSegunda linha' } });
  fireEvent.change(screen.getByLabelText('Tag'), { target: { value: 'Talentos de campo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar poder' }));
  expect(screen.getByRole('heading', { name: 'Talentos de campo' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Poder de teste' }));
  fireEvent.change(screen.getByLabelText('Tag de Poder de teste'), { target: { value: 'Técnicas' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar tag' }));
  expect(readOrdemSheets()[0].abilities).toContainEqual(expect.objectContaining({
    tag: 'Técnicas', detail: 'Primeira linha\nSegunda linha',
  }));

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
