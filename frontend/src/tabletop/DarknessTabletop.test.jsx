import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DarknessTabletop from './DarknessTabletop';
import * as api from '../services/mesaApi';

jest.mock('../services/mesaApi', () => ({
  buscarCampanhaPorCodigo: jest.fn(), ativarCena: jest.fn(), atualizarModoCombate: jest.fn(),
  salvarTurnoCombate: jest.fn(), atualizarInimigoCampanha: jest.fn(), definirIniciativa: jest.fn(),
}));
const mockPlace = jest.fn();
let mockOldUpdate;
jest.mock('../pages/mesa', () => function Plane({ session }) {
  const Bridge = require('./SessionBridge').default;
  const useCampaignState = require('./useCampaignState').default;
  mockOldUpdate = useCampaignState(session)[1];
  return <div>Plano<Bridge session={session} place={mockPlace} /></div>;
});
jest.mock('../pages/Tabletop3D', () => function Model({ session }) {
  const Bridge = require('./SessionBridge').default;
  return <div>Modelo<Bridge session={session} place={mockPlace} /></div>;
});
const npc = { id: 'e', nome: 'Ana', tipo: 'npc', dados: { condicoesAtivas: ['legado'], defesa: 4 } };
const campaign = {
  id: 'c', codigo: 'PART01', membros: [{ ficha_id: 'a&b', nome: 'Lia' }],
  inimigos: [npc], iniciativas: { 'npc:e': 12 }, modo: 'mapa', midiaAtivaId: 'plan',
  cenas: [
    { id: 'a', nome: 'Sala', mapasBatalha: [{ id: 'plan', nome: 'Chão', url: '/a.png' }] },
    { id: 'b', nome: 'Porão', mapasBatalha: [{ id: 'vol', nome: 'Cubo', mapa3dId: 'model' }] },
  ], mapas3D: [{ id: 'model' }],
};
const click = name => fireEvent.click(screen.getByRole('button', { name }));
async function open(role = 'mestre', allow3D = true) {
  api.buscarCampanhaPorCodigo.mockResolvedValue({ ...campaign, cenaAtiva: campaign.cenas[0] });
  render(<DarknessTabletop params={new URLSearchParams({ campanha: 'PART01', papel: role })} allow3D={allow3D} />);
  await screen.findByText('Plano');
  if (role === 'mestre') click('Combate');
}
test('uma campanha e o mesmo turno entre palcos, sem aceitar atualizações do anterior', async () => {
  api.salvarTurnoCombate.mockImplementation(async (_, next) => next);
  await open();
  click('Iniciar combate');
  await screen.findByText('Encerrar combate');
  expect(api.atualizarModoCombate).toHaveBeenCalledWith('c', true, false);
  click('Iniciar turno');
  await screen.findByText('Ana · Jogando agora');
  expect(api.salvarTurnoCombate).toHaveBeenCalledWith('c', expect.objectContaining({ chave: 'npc:e' }), 0);
  click('Mapas');
  click(/3D · Porão/);
  await screen.findByText('Modelo');
  expect(api.ativarCena).toHaveBeenCalledWith('c', 'b', 'mapa', 'vol');
  mockOldUpdate(campaign);
  expect(screen.queryByText('Plano')).toBeNull();
  click('Combate');
  expect(screen.getByText('Ana · Jogando agora')).toBeInTheDocument();
  click('Mapas');
  click(/2D · Sala/);
  await screen.findByText('Plano');
  expect(api.buscarCampanhaPorCodigo).toHaveBeenCalledTimes(1);
});
test('ficha vinculada e condições do encontro conservam IDs e campos anteriores', async () => {
  api.atualizarInimigoCampanha.mockImplementation(async (_, record) => record);
  await open();
  click('Fichas');
  click('Abrir ficha completa');
  expect(screen.getByTitle('Ficha de Lia').src).toContain('senha=a%26b');
  fireEvent.change(screen.getByLabelText('Participante'), { target: { value: 'enemy:e' } });
  click('Enfraquecido');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Enfraquecido' })).toHaveAttribute('aria-pressed', 'true'));
  expect(api.atualizarInimigoCampanha).toHaveBeenCalledWith('c', { ...npc, condicoesAtivas: ['legado', 'enfraquecido'] });
  click('Colocar no mapa');
  await waitFor(() => expect(mockPlace).toHaveBeenCalledWith(expect.objectContaining({ id: 'e' })));
});
test('jogador não monta o painel do mestre', async () => {
  await open('jogador');
  expect(screen.queryByLabelText('Darkness Tabletop')).toBeNull();
});
test('mestre sem 3D não recebe atalho de ativação e falha de gravação mantém o estado', async () => {
  await open('mestre', false);
  click('Mapas');
  expect(screen.queryByText(/3D · Porão/)).toBeNull();
  click('Combate');
  api.atualizarModoCombate.mockRejectedValueOnce(new Error('Sem conexão'));
  click('Iniciar combate');
  await screen.findByText('Sem conexão');
  expect(screen.getByText('Iniciar combate')).toBeEnabled();
});
