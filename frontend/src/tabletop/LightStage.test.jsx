import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import DarknessTabletop from './DarknessTabletop';
import { readView } from './mapViews';
import { buscarCampanhaPorCodigo, salvarEstadoToken3D } from '../services/mesaApi';

jest.mock('../pages/Tabletop3D', () => { throw new Error('Modo leve carregou o palco 3D'); });
jest.mock('./mapViews', () => ({ viewSource: () => ({ key: 's', version: 'v' }), readView: jest.fn(), signal: 'ready' }));
jest.mock('../services/mesaApi', () => ({
  buscarCampanhaPorCodigo: jest.fn(), obterEstadoToken3D: t => t.state,
  ouvirCampanha: () => () => {}, salvarEstadoToken3D: jest.fn(),
}));
const scene = { id: 's', mapasBatalha: [{ id: 'link', mapa3dId: 'm' }] };
beforeEach(() => {
  sessionStorage.setItem('darkness:view', 'iso');
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = jest.fn();
  buscarCampanhaPorCodigo.mockResolvedValue({
    id: 'c', codigo: 'TEST', cenaAtiva: scene, cenas: [scene], mapas3D: [{ id: 'm', nome: 'Piso' }],
    midiaAtivaId: 'link', modo: 'mapa', tokens: [
      { id: 'a', nome: 'Visível', state: { x: 1, z: 0 } },
      { id: 'b', nome: 'Secreto', state: { x: 1, z: 1, hidden: true } },
      { id: 'd', nome: 'Distante', state: { x: 1, z: 1, sceneId: 'outra' } },
    ],
  });
});
afterEach(() => sessionStorage.removeItem('darkness:view'));
function open() {
  return render(<DarknessTabletop allow3D params={new URLSearchParams('campanha=TEST&papel=jogador&senha=ana')} />);
}
test('o jogador entra direto na vista leve, sem geometria ou comandos de movimento', async () => {
  readView.mockResolvedValue({ blob: new Blob(), view: { mode: 'iso', width: 100, height: 100, origin: [50, 50], scale: 10 } });
  const { unmount } = open();
  const token = await screen.findByRole('button', { name: 'Visível' });
  expect(token).toBeDisabled();
  expect(screen.queryByLabelText('Secreto')).toBeNull();
  expect(screen.queryByLabelText('Distante')).toBeNull();
  fireEvent.click(screen.getByAltText('Piso'));
  expect(salvarEstadoToken3D).not.toHaveBeenCalled();
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
});
test('sem representação aprovada o modo leve aguarda sem baixar o 3D', async () => {
  readView.mockResolvedValue(null);
  open();
  await screen.findByText(/Vista indisponível/);
  expect(screen.getByRole('button', { name: 'Abrir 3D' })).toBeEnabled();
});
