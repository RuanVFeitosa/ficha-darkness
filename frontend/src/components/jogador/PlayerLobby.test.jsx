import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import PlayerCampaign from './PlayerCampaign';
import { buscarCampanhaPorCodigo, desvincularFicha, vincularFicha } from '../../services/mesaApi';
import { confirmarDialogo } from '../ui/DialogoGlobal';

jest.mock('../../services/mesaApi', () => ({
  buscarCampanhaPorCodigo: jest.fn(), resolverCapaCampanha: async item => item,
  vincularFicha: jest.fn(), desvincularFicha: jest.fn(),
}));
jest.mock('../ui/DialogoGlobal', () => ({ confirmarDialogo: jest.fn() }));

const campaign = {
  id: 'mesa', codigo: 'NOITE7', nome: 'Noite', sistema: 'ordem', lobby_sinopse: 'A última ligação.',
  membros: [
    { id: 'a', nome: 'Ana', ficha_id: 'ordem:ana' },
    { id: 'b', nome: 'Bruno', ficha_id: 'ordem:bruno', lobby_jogador: 'Rui' },
  ],
};
const sheets = [{ id: 'ana', nome: 'Ana', sistema: 'ordem' }, { id: 'lia', nome: 'Lia', sistema: 'ordem' }];
const open = onLeave => {
  buscarCampanhaPorCodigo.mockResolvedValue(campaign);
  render(<PlayerCampaign code="NOITE7" enrolled sheets={sheets} playerName="Maria" playerCode="1234" onLeave={onLeave} />);
  return screen.findByText(campaign.lobby_sinopse);
};

test('separa fichas próprias, jogadores, convite sem credenciais e biblioteca protegida', async () => {
  await open();
  expect(screen.getAllByText('Acessar ficha')).toHaveLength(1);
  expect(screen.queryByLabelText('Opções de Bruno')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Convidar jogadores'));
  expect(screen.getByDisplayValue(window.location.origin + '/?conviteCampanha=NOITE7')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Jogadores'));
  expect(screen.getByText('Rui')).toBeInTheDocument();
  expect(screen.getByText('Maria')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Biblioteca'));
  expect(screen.getByLabelText(/Chave privada de Ana/)).toBeInTheDocument();
});

test('adiciona só fichas disponíveis e permite escolher o agente da mesa', async () => {
  vincularFicha.mockResolvedValue({ id: 'c', nome: 'Lia', ficha_id: 'ordem:lia' });
  await open();
  fireEvent.click(screen.getByText('Adicionar agentes'));
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fireEvent.click(screen.getByText('Adicionar ao lobby'));
  const select = await screen.findByLabelText('Entrar na mesa como');
  expect(vincularFicha).toHaveBeenCalledWith('mesa', 'ordem:lia', { nome: 'Lia', lobby_jogador: 'Maria' });
  fireEvent.change(select, { target: { value: 'c' } });
  expect(screen.getByText('Entrar no Tabletop')).toHaveAttribute('href', expect.stringContaining('vinculo=ordem%3Alia'));
});

test('a saída exige confirmação e mantém os vínculos de terceiros', async () => {
  const leave = jest.fn();
  confirmarDialogo.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await open(leave);
  fireEvent.click(screen.getByText('Sair da campanha'));
  await waitFor(() => expect(confirmarDialogo).toHaveBeenCalledTimes(1));
  expect(desvincularFicha).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Sair da campanha'));
  await waitFor(() => expect(leave).toHaveBeenCalledWith(campaign));
  expect(desvincularFicha).toHaveBeenCalledTimes(1);
  expect(desvincularFicha).toHaveBeenCalledWith('mesa', 'ordem:ana');
});
