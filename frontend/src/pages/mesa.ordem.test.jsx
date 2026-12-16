import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import Mesa from './mesa';
import { buscarCampanhaPorCodigo, criarCampanhaMesa } from '../services/mesaApi';

jest.mock('react-markdown', () => () => null);
jest.mock('remark-gfm', () => () => null);

test('o mestre cria uma cena de Ordem pelo escudo e a encontra na galeria após salvar', async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  try {
    const campaign = await criarCampanhaMesa('Arquivo', '2d', 'ordem', 'ORDEM7');
    window.history.replaceState({}, '', '/?campanha=ORDEM7&sistema=ordem&papel=mestre');
    render(<Mesa />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cenas e mapas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nova cena' }));
    const editor = within(screen.getByRole('dialog', { name: 'Nova cena' }));
    fireEvent.change(editor.getByLabelText('Nome da cena'), { target: { value: 'Corredor' } });
    const save = editor.getByRole('button', { name: 'Salvar cena' });
    expect(save).toBeVisible();
    fireEvent.click(save);
    expect(await screen.findByRole('article', { name: 'Corredor' })).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Nova cena' })).toBeNull();
    expect((await buscarCampanhaPorCodigo(campaign.codigo)).cenas).toMatchObject([{ nome: 'Corredor' }]);
  } finally {
    window.matchMedia = matchMedia;
    window.history.replaceState({}, '', '/');
  }
});
