import React from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import DarknessEncounters from './DarknessEncounters';
import { ESPIRAL_ENCOUNTERS_KEY } from '../../utils/espiralEncounters';
import { confirmarDialogo } from '../ui/DialogoGlobal';
import { compressProfileImage, prepareTokenImage } from '../../services/imageCompression';
import { prepareEncounterImages, readEncounterImage } from '../../services/encounterImages';

jest.mock('../../services/encounterImages', () => ({
  ...jest.requireActual('../../services/encounterImages'),
  prepareEncounterImages: jest.fn(),
  readEncounterImage: jest.fn(),
}));

jest.mock('../../services/imageCompression', () => ({ compressProfileImage: jest.fn(), prepareTokenImage: jest.fn() }));

jest.mock('../ui/DialogoGlobal', () => ({ confirmarDialogo: jest.fn(() => Promise.resolve(true)) }));

test.each([
  ['QuotaExceededError', /Espaço do navegador insuficiente/],
  ['SecurityError', /bloqueou o armazenamento local/],
])('preserva arquivo e rascunho após %s e permite repetir a gravação', (name, message) => {
  const original = JSON.stringify({ version: 1, records: [] });
  localStorage.setItem(ESPIRAL_ENCOUNTERS_KEY, original);
  render(<DarknessEncounters />);
  fireEvent.click(screen.getByRole('button', { name: 'Criar NPC' }));
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Vigia' } });
  const write = jest.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('detalhe reservado', name);
  });
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
    expect(within(screen.getByRole('dialog')).getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/detalhe reservado/)).toBeNull();
    expect(screen.getByLabelText('Nome')).toHaveValue('Vigia');
    expect(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).toBe(original);
  } finally {
    write.mockRestore();
  }
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  expect(JSON.parse(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).records[0].name).toBe('Vigia');
});

test('falha no IndexedDB mantém o token no editor e não publica referência quebrada', async () => {
  prepareEncounterImages.mockRejectedValueOnce(new DOMException('privado', 'QuotaExceededError'));
  render(<DarknessEncounters storageKey="arquivo-local" />);
  fireEvent.click(screen.getByRole('button', { name: 'Criar NPC' }));
  const source = 'data:image/png;base64,AAAA';
  fireEvent.change(screen.getByLabelText('URL do token 3D'), { target: { value: source } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  expect(await screen.findByText(/Espaço do navegador insuficiente/)).toBeInTheDocument();
  expect(screen.getByLabelText('URL do token 3D')).toHaveValue(source);
  expect(prepareEncounterImages).toHaveBeenCalledWith(expect.any(Object), expect.any(Object), 'arquivo-local');
  expect(localStorage.getItem('arquivo-local')).toBeNull();
  expect(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).toBeNull();
});

test('envia, salva, reabre e remove retrato e token de corpo inteiro separadamente', async () => {
  prepareEncounterImages.mockImplementationOnce(async record => ({
    ...record, profileImage: 'encounter-image:v1:webp:portrait', tabletopTokenImage: 'encounter-image:v1:webp:token',
  }));
  readEncounterImage.mockImplementation(async ref => new Blob([ref]));
  const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => 'blob:preview');
  URL.revokeObjectURL = jest.fn();
  try {
  compressProfileImage.mockResolvedValue('data:image/webp;base64,portrait');
  prepareTokenImage.mockResolvedValue('data:image/webp;base64,token');
  render(<DarknessEncounters />);
  fireEvent.click(screen.getByRole('button', { name: 'Criar NPC' }));
  fireEvent.click(screen.getByText('Personalizar retrato e token'));
  const file = new File(['image'], 'npc.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Enviar foto de perfil'), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByAltText('Foto de perfil de Novo NPC')).toHaveAttribute('src', 'data:image/webp;base64,portrait'));
  fireEvent.change(screen.getByLabelText('Enviar token 3d'), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByAltText('Token 3D de Novo NPC')).toHaveAttribute('src', 'data:image/webp;base64,token'));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir ficha de Novo NPC' }));
  expect(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).not.toMatch(/base64|blob:/);
  fireEvent.click(screen.getByText('Personalizar retrato e token'));
  expect(await screen.findByAltText('Token 3D de Novo NPC')).toHaveAttribute('src', 'blob:preview');
  fireEvent.click(screen.getByRole('button', { name: 'Remover foto de perfil' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  const record = JSON.parse(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).records[0];
  expect(record.profileImage).toBe('');
  expect(record.tabletopTokenImage).toBe('encounter-image:v1:webp:token');
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  } finally {
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
  }
});

test('falha no upload preserva a imagem anterior e permite salvar', async () => {
  prepareTokenImage.mockRejectedValue(new Error('Imagem inválida'));
  render(<DarknessEncounters />);
  fireEvent.click(screen.getByRole('button', { name: 'Criar NPC' }));
  fireEvent.click(screen.getByText('Personalizar retrato e token'));
  fireEvent.change(screen.getByLabelText('URL do token 3D'), { target: { value: '/token.png' } });
  fireEvent.change(screen.getByLabelText('Enviar token 3d'), { target: { files: [new File(['bad'], 'bad.png', { type: 'image/png' })] } });
  await waitFor(() => expect(screen.getByText('Imagem inválida')).toBeInTheDocument());
  expect(screen.getByAltText('Token 3D de Novo NPC')).toHaveAttribute('src', '/token.png');
  expect(screen.getByRole('button', { name: 'Salvar ficha' })).toBeEnabled();
});
beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  confirmarDialogo.mockResolvedValue(true);
  global.structuredClone = value => JSON.parse(JSON.stringify(value));
  Object.defineProperty(global, 'crypto', { configurable: true, value: { randomUUID: jest.fn().mockReturnValueOnce('first').mockReturnValueOnce('second').mockReturnValue('third') } });
});

test('cria, edita e reabre a mesma ficha ESPIRAL para NPC e inimigo', () => {
  localStorage.setItem('darkness_npcs', '[{"id":"legacy","nome":"Darkness NPC"}]');
  const view = render(<DarknessEncounters />);
  expect(screen.queryByText('Darkness NPC')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Criar NPC' }));
  fireEvent.click(screen.getByText('Personalizar retrato e token'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.queryByLabelText('Força')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Aliada' } });
  fireEvent.change(screen.getByLabelText('Pasta'), { target: { value: 'Conselho' } });
  fireEvent.change(screen.getByLabelText('Razão'), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Criar inimigo' }));
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ameaça' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  view.unmount();
  render(<DarknessEncounters />);
  fireEvent.click(screen.getByRole('button', { name: 'Abrir ficha de Aliada' }));
  expect(screen.getByLabelText('Razão')).toHaveValue('4');
  fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'inimigo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  expect(JSON.parse(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).records.map(item => item.tipo)).toEqual(['inimigo', 'inimigo']);
  expect(localStorage.getItem('darkness_npcs')).toBe('[{"id":"legacy","nome":"Darkness NPC"}]');
});

test('incorpora equipamentos, habilidades e lesões e calcula dano com a fórmula ESPIRAL', () => {
  render(<DarknessEncounters />);
  fireEvent.click(screen.getByRole('button', { name: 'Criar inimigo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Equipamentos' }));
  fireEvent.change(screen.getByLabelText('Item do Acervo'), { target: { value: 'arma-pistola' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));
  const weapon = screen.getAllByRole('article').find(article => within(article).queryByLabelText('Dano de Pistola'));
  fireEvent.change(screen.getByLabelText('Dano de Pistola'), { target: { value: '2d6+2' } });
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  fireEvent.click(within(weapon).getByRole('button', { name: 'Rolar dano' }));
  expect(screen.getByText('Dano · Pistola · Dano rolado')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Lesão Moderada' })).toBeInTheDocument();
  expect(screen.getByText('Dados: 1, 1')).toBeInTheDocument();
  expect(screen.getByText('4', { selector: 'strong' })).toBeInTheDocument();
  random.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'Habilidades', exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar habilidade' }));
  fireEvent.change(screen.getByLabelText('Nível de Golpe Calculado'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lesões' }));
  fireEvent.change(screen.getByLabelText('Nota da lesão'), { target: { value: 'Queda' } });
  fireEvent.click(screen.getByRole('button', { name: 'Registrar lesão' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  const record = JSON.parse(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).records[0];
  expect(record.weapons).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Pistola', damage: '2d6+2' })]));
  expect(record.evolution.abilities[0].level).toBe(2);
  expect(record.injuries[0].note).toBe('Queda');
});

test('cancelar alterações não grava uma ficha incompleta', async () => {
  render(<DarknessEncounters />);
  fireEvent.click(screen.getByRole('button', { name: 'Criar NPC' }));
  fireEvent.click(screen.getByText('Personalizar retrato e token'));
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Rascunho' } });
  fireEvent.click(screen.getByRole('button', { name: 'Fechar ficha de encontro' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(confirmarDialogo).toHaveBeenCalled();
  expect(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).toBeNull();
});


test('nova ficha usa Darkness e exibe teste por êxitos', () => {
  render(<DarknessEncounters/>);
  fireEvent.click(screen.getByRole('button', { name: 'Criar inimigo' }));
  expect(screen.getByRole('dialog', { name: 'Novo inimigo' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Vigia' } });
  fireEvent.click(screen.getByRole('button', { name: 'Rolar teste' }));
  expect(screen.getByText(/êxitos/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  expect(JSON.parse(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).records[0]).toMatchObject({ name: 'Vigia', ruleset: 'protocolo-darkness-v1' });
});

test('adapta encontro Absoluto em uma cópia e conserva a ficha de referência', () => {
  const legacy = { id: 'old', tipo: 'npc', nome: 'Aliada antiga', atributos: { forca: 3, inteligencia: 3 }, dominios: { razao: 2 } };
  localStorage.setItem('darkness_npcs', JSON.stringify([legacy]));
  render(<DarknessEncounters legacyRecords={[legacy]}/>);
  fireEvent.click(screen.getByRole('button', { name: 'Adaptar para Darkness' }));
  expect(screen.getByLabelText('Nome')).toHaveValue('Aliada antiga');
  fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
  const saved = JSON.parse(localStorage.getItem(ESPIRAL_ENCOUNTERS_KEY)).records[0];
  expect(saved).toMatchObject({ ruleset: 'protocolo-darkness-v1', legacySourceId: 'old', adaptationSource: { original: legacy } });
  expect(JSON.parse(localStorage.getItem('darkness_npcs'))).toEqual([legacy]);
  expect(screen.getByRole('button', { name: 'Adaptado' })).toBeDisabled();
});
