import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { setImmediate } from 'timers';
import { serialize, deserialize } from 'v8';
import UnifiedDemo from './UnifiedDemo';

jest.mock('./stages/ModelStage', () => {
  throw new Error('O modo leve não deve importar o palco 3D');
});

beforeEach(() => {
  global.setImmediate = setImmediate;
  global.indexedDB = new IDBFactory();
  global.structuredClone = value => deserialize(serialize(value));
  sessionStorage.clear();
});

test('mestre pode pré-selecionar a vista leve, mudar de mapa e recarregar sem WebGL', async () => {
  const { unmount } = render(<UnifiedDemo />);
  expect(await screen.findByAltText('Arquivo central')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '2.5D leve' }));
  fireEvent.click(screen.getByRole('button', { name: /Depósito/ }));
  expect(await screen.findByLabelText('Depósito isométrico')).toBeInTheDocument();
  expect(screen.queryByAltText('Arquivo central')).toBeNull();
  fireEvent.click(screen.getByLabelText('Aumentar zoom'));
  expect(screen.getByLabelText('Restaurar zoom')).toHaveTextContent('150%');
  unmount();
  render(<UnifiedDemo />);
  expect(await screen.findByLabelText('Depósito isométrico')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '2.5D leve' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: /Arquivo central/ }));
  expect(await screen.findByAltText('Arquivo central')).toBeInTheDocument();
  expect(screen.queryByLabelText('Depósito isométrico')).toBeNull();
});

test('jogador pode mudar a vista local mas não a cena nem o token alheio', async () => {
  render(<UnifiedDemo player />);
  await screen.findByAltText('Arquivo central');
  expect(screen.getByRole('button', { name: /Depósito/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: '2.5D leve' })).toBeEnabled();
  expect(screen.getByRole('button', { name: '12 Helena' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '17 Marcos' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Combate' })).toBeNull();
});

test('mestre reordena a iniciativa e acompanha o turno sem mudar o token selecionado', async () => {
  render(<UnifiedDemo />);
  await screen.findByAltText('Arquivo central');
  const click = name => fireEvent.click(screen.getByRole('button', { name }));
  click('Combate');
  fireEvent.change(screen.getByLabelText('Iniciativa de Helena'), { target: { value: '19' } });
  click('Salvar iniciativa de Helena');
  const helena = await screen.findByRole('button', { name: '19 Helena' });
  click('Iniciar turno');
  await screen.findByText('Rodada 1 · Helena · Jogando agora');
  expect(helena).toHaveAttribute('aria-current', 'step');
  expect(screen.getByRole('button', { name: '17 Marcos' })).toHaveAttribute('aria-pressed', 'true');
  click('Encerrar turno');
  await screen.findByText('Rodada 1 · Helena · Turno encerrado');
  click('Próximo turno →');
  await screen.findByText('Rodada 1 · Marcos · Jogando agora');
  click('Encerrar combate');
  await screen.findByText('Aguardando início do turno');
});
