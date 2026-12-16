import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import OrdemScenes from './OrdemScenes';

const entry = { id: 'a', nome: 'Entrada', imagem_url: 'hall.jpg', mapa_url: 'hall-map.jpg' };
const lab = { id: 'b', nome: 'Laboratório', imagensCena: [{ id: 'night', nome: 'À noite', url: 'night.webp' }],
  mapasBatalha: [{ id: 'floor', nome: 'Térreo', url: 'floor.png' }, { id: 'roof', nome: 'Telhado', url: 'roof.jpg' }] };
function setup(props = {}) {
  const actions = { onPresent: jest.fn(), onEdit: jest.fn(), onRemove: jest.fn() };
  render(<OrdemScenes current={entry} mode="cena" groups={[[ 'Clínica', [entry, lab] ]]} {...actions} {...props} />);
  return actions;
}
const button = name => screen.getByRole('button', { name });

test('prévia privada mantém a cena no ar e permite escolher o mapa antes de apresentar', () => {
  const { onPresent } = setup();
  fireEvent.click(button('Ver mídias de Laboratório'));
  expect(onPresent).not.toHaveBeenCalled();
  expect(screen.getByText('Prévia do mestre')).toBeVisible();
  expect(within(screen.getByRole('article', { name: 'Entrada' })).getByText('No ar')).toBeVisible();
  fireEvent.click(button(/Telhado/));
  expect(onPresent).toHaveBeenCalledWith(lab, 'mapa', expect.objectContaining({ id: 'roof' }));
});

test('identifica o mapa ativo e aceita cenas com URLs antigas', () => {
  setup({ current: lab, mode: 'mapa', mediaId: 'roof' });
  expect(button(/Telhado/)).toHaveAttribute('aria-pressed', 'true');
  expect(button(/Térreo/)).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(button('Ver mídias de Entrada'));
  expect(within(screen.getByRole('complementary')).getAllByRole('button')).toHaveLength(3);
  fireEvent.click(button('Voltar à ativa'));
  expect(button(/Telhado/)).toHaveAttribute('aria-pressed', 'true');
});

test('pesquisa por cena e pasta sem acentos e restaura o estado recolhido', () => {
  setup();
  fireEvent.click(button(/Clínica/));
  const search = value => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
  search('laboratorio');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  search('clinica');
  expect(screen.getAllByRole('article')).toHaveLength(2);
  search('');
  expect(screen.queryByRole('article')).toBeNull();
});

test('preserva a cutscene e as ações da biblioteca', () => {
  const scene = { ...entry, cenaEspecial: { cutscene: { id: 'intro' } } };
  const actions = setup({ current: scene, groups: [['Sem pasta', [scene]]] });
  fireEvent.click(button('Nova cena'));
  fireEvent.click(button('Editar Entrada'));
  fireEvent.click(button('Excluir Entrada'));
  expect(actions.onEdit.mock.calls).toEqual([[], [scene]]);
  expect(actions.onRemove).toHaveBeenCalledWith(scene);
  fireEvent.click(button('Cutscene'));
  expect(actions.onPresent).toHaveBeenCalledWith(scene, 'especial', undefined);
});
