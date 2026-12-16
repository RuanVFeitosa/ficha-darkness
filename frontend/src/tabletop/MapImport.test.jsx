import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import MapImport from './MapImport';
import { enviarImagemCena, salvarCena, buscarCampanhaPorCodigo } from '../services/mesaApi';
import { sceneCatalog } from './core/sceneCatalog';

jest.mock('../services/mesaApi', () => ({
  enviarImagemCena: jest.fn(), salvarCena: jest.fn(), buscarCampanhaPorCodigo: jest.fn(),
  validarArquivoImagem: file => file,
}));
const campaign = { id: 'mesa', codigo: 'TEST', cenas: [{ id: 'old' }] };
beforeEach(() => {
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = jest.fn();
  global.crypto = { randomUUID: () => 'novo' };
  enviarImagemCena.mockResolvedValue('local-image://nova');
  salvarCena.mockResolvedValue({ id: 'new' });
  buscarCampanhaPorCodigo.mockImplementation(async () => ({
    ...campaign, cenas: [...campaign.cenas, { ...salvarCena.mock.calls[0][1], id: 'new' }],
  }));
});
test.each([false, true])('importa sem sobrescrever a cena anterior, grade isométrica %s', async iso => {
  const done = jest.fn(), update = jest.fn();
  render(<MapImport session={{ campaign, update }} initial={{ iso }} done={done} />);
  const file = new File(['img'], 'Mapa.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Arquivo do mapa'), { target: { files: [file] } });
  fireEvent.load(screen.getByAltText('Prévia da imagem'), { target: {} });
  fireEvent.change(screen.getByLabelText('Linhas'), { target: { value: '12' } });
  fireEvent.change(screen.getByLabelText('Ajuste X'), { target: { value: '35' } });
  fireEvent.click(screen.getByText('Salvar na biblioteca'));
  await waitFor(() => expect(done).toHaveBeenCalled());
  expect(enviarImagemCena).toHaveBeenCalledWith('mesa', file, 'mapa');
  const scene = salvarCena.mock.calls[0][1];
  expect(scene.id).toBeUndefined();
  expect(scene.mapasBatalha[0]).toMatchObject({ url: 'local-image://nova', tabletopGrid: { diamond: iso, rows: 12, offsetX: 35 } });
  const next = update.mock.calls[0][0]({ ...campaign, turnoCombate: { rodada: 3 } });
  expect(next.turnoCombate.rodada).toBe(3);
  expect(next.cenas[0]).toBe(campaign.cenas[0]);
  expect(Boolean(sceneCatalog(next, { master: true })[1].entries[0].isometric)).toBe(iso);
});
