import React from 'react';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import CampaignLobby from './CampaignLobby';
import { gerenciarLobby } from '../../services/masterAccounts';
import { readMaterials } from '../../services/materialImport';
jest.mock('../../services/materialImport', () => ({ readMaterials: jest.fn() }));

jest.mock('../../services/masterAccounts', () => ({ gerenciarLobby: jest.fn() }));
jest.mock('../../services/personagemApi', () => ({ urlApi: path => '/api' + path }));
const campaign = { id: 'mesa', membros: [{ id: 'a', nome: 'Ana' }, { id: 'b', nome: 'Bia' }] };
const material = { id: 'eco', tipo: 'Homebrew', titulo: 'Eco', texto: 'Ouvir o passado', dados: '1d6' };
const original = global.fetch;
afterEach(() => { global.fetch = original; sessionStorage.clear(); });

test('filtra por categoria e título sem acentos, limpa filtros e recolhe a seção', async () => {
  const medicine = { id:'item', tipo:'Suplemento', titulo:'Analgésico', categoria:'Itens',
    texto:'Categoria I · Espaços 0,5\nFornece resistência a dano 2.' };
  gerenciarLobby.mockResolvedValueOnce({ materiais:[medicine,material], acessos:[] });
  render(<CampaignLobby master campaign={campaign} />);
  const name = await screen.findByText('Analgésico');
  expect(screen.queryByText('Dano')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Itens · 1'));
  expect(name).not.toBeVisible();
  fireEvent.click(screen.getByText('Itens · 1'));
  fireEvent.change(screen.getByLabelText('Filtrar por categoria'), {target:{value:'Itens'}});
  expect(screen.queryByText('Eco')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Buscar na biblioteca'), {target:{value:'analgesico'}});
  expect(name).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:/Homebrews/}));
  fireEvent.click(screen.getByText('Limpar filtros'));
  expect(screen.getByText('Eco')).toBeVisible();
  expect(screen.getByText('Analgésico')).toBeVisible();
});

test('mostra os itens antigos separados e preserva o original se a gravação estiver incompleta', async () => {
  const old = { id:'anterior', tipo:'Homebrew', categoria:'Outros', fonte:'Itens.pdf', pagina:1,
    titulo:'EQUIPAMENTOS', texto:'EQUIPAMENTOS\nGERAIS\nAcessórios\nCâmera. Grava imagens.\nRádio. Transmite voz.' };
  const confirm = jest.spyOn(window,'confirm').mockReturnValue(true);
  gerenciarLobby.mockResolvedValueOnce({ materiais:[old], acessos:[] })
    .mockResolvedValueOnce({ materiais:[old], acessos:[], importados:0 });
  render(<CampaignLobby master campaign={campaign} />);
  fireEvent.click(await screen.findByText('Câmera'));
  expect(screen.getByText('Rádio')).toBeVisible();
  fireEvent.click(screen.getAllByRole('button',{name:'Salvar 2 cards separados'})[0]);
  expect(await screen.findByRole('alert')).toHaveTextContent('original foi preservado');
  expect(gerenciarLobby).toHaveBeenLastCalledWith(expect.objectContaining({ acao:'importar', itens:[
    expect.objectContaining({titulo:'Câmera'}),expect.objectContaining({titulo:'Rádio'}),
  ] }));
  confirm.mockRestore();
});

test('exibe versões, ficha de poder e equipamento antigo sem mudar o texto da edição', async () => {
  const weapon = { ...material, id:'m', titulo:'Machete', categoria:'Outros', texto:'Categoria 0 · Dano 1d6 · Crítico 19 · Espaços 1' };
  gerenciarLobby.mockResolvedValueOnce({ acessos: [], materiais: [
    weapon,
    { ...material, id:'r', categoria:'Rituais', texto:'ENERGIA 2\nAlcance: curto\nEcoa.\nDiscente (+2 PE): repete.\nVerdadeiro (+5 PE): amplifica.\nTABELA: Eco\n1d4' },
    { ...material, id:'p', categoria:'Poderes', titulo:'Tenaz', texto:'Tenaz. Você recebe resistência.' },
  ] });
  render(<CampaignLobby master campaign={campaign} />);
  fireEvent.click(await screen.findByText('Eco'));
  expect(screen.getByRole('img',{ name:'Energia' })).toBeInTheDocument();
  expect(screen.getByText('+2 PE')).toBeVisible();
  expect(screen.getByText('+5 PE')).toBeVisible();
  expect(screen.getByText('1d4')).not.toBeVisible();
  fireEvent.click(screen.getByText('TABELA: Eco'));
  expect(screen.getByText('1d4')).toBeVisible();
  expect(screen.getByText('Você recebe resistência.')).toBeVisible();
  expect(screen.getByText('Gerenciar poder')).toBeVisible();
  expect(screen.getByText('Armas · 1')).toBeVisible();
  expect(screen.getByText('19')).toBeVisible();
  fireEvent.click(screen.getByText('Machete'));
  fireEvent.click(screen.getByText('Machete').closest('details').querySelector('button'));
  expect(screen.getByLabelText('Categoria')).toHaveValue('Armas');
  expect(screen.getByLabelText('Conteúdo')).toHaveValue(weapon.texto);
});

test('importa na campanha aberta e mostra a categoria e a página', async () => {
  const item = { ...material, categoria: 'Rituais', fonte: 'eco.png', pagina: 1 };
  gerenciarLobby.mockResolvedValueOnce({ materiais: [], acessos: [] })
    .mockResolvedValueOnce({ materiais: [item], importados: 1, acessos: [] });
  readMaterials.mockResolvedValueOnce([item]);
  render(<CampaignLobby master campaign={campaign} />);
  fireEvent.click(await screen.findByText('Importar PDF ou imagens'));
  const input = screen.getByLabelText('Arquivos');
  fireEvent.change(input, { target: { files: [new File(['teste'], 'eco.png')] } });
  fireEvent.submit(input.form);
  expect(await screen.findByText('Rituais · 1')).toBeInTheDocument();
  expect(screen.getByText('eco.png · pág. 1')).toBeInTheDocument();
  expect(gerenciarLobby).toHaveBeenLastCalledWith({ campanha:'mesa', acao:'importar', itens:[item] });
});

test('mestre publica material com rolagem e gera chave para uma ficha', async () => {
  gerenciarLobby.mockResolvedValueOnce({ materiais: [], acessos: [] })
    .mockResolvedValueOnce({ materiais: [material], acessos: [] })
    .mockResolvedValueOnce({ materiais: [material], acessos: ['a'], novaChave: 'segredo' });
  render(<CampaignLobby master campaign={campaign} />);
  fireEvent.click(await screen.findByText('Novo material'));
  for (const [label, value] of [['Título', material.titulo], ['Conteúdo', material.texto], ['Rolagem opcional', material.dados]]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByText('Publicar na campanha'));
  expect(await screen.findByText('Eco')).toBeInTheDocument();
  expect(gerenciarLobby).toHaveBeenCalledWith(expect.objectContaining({ acao: 'salvar', texto: material.texto, dados: '1d6', campanha: 'mesa' }));
  fireEvent.click(screen.getAllByText('Gerar chave')[0]);
  expect(await screen.findByDisplayValue('segredo')).toBeInTheDocument();
  expect(gerenciarLobby).toHaveBeenLastCalledWith({ acao: 'gerar', campanha: 'mesa', membro: 'a' });
});

test('a chave autoriza a biblioteca e rolagem só para o personagem escolhido', async () => {
  global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ materiais: [material] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ faces: [5], total: 5 }) });
  render(<CampaignLobby campaign={campaign} linked={campaign.membros} playerCode="1234" />);
  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Chave privada de Ana/), { target: { value: 'segredo' } });
  fireEvent.click(screen.getByText('Abrir biblioteca'));
  fireEvent.click(await screen.findByText('Eco'));
  fireEvent.click(screen.getByText('Rolar 1d6'));
  expect(await screen.findByText(/Total 5/)).toBeInTheDocument();
  expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({ campanha: 'mesa', membro: 'a', chave: 'segredo', acao: 'rolar', id: 'eco' });
  fireEvent.change(screen.getByLabelText('Usar como'), { target: { value: 'b' } });
  await waitFor(() => expect(screen.getByLabelText(/Chave privada de Bia/)).toBeInTheDocument());
  expect(screen.queryByText('Eco')).not.toBeInTheDocument();
});
