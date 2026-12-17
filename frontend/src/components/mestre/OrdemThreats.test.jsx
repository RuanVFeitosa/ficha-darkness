import React from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import OrdemThreats from './OrdemThreats';
import { creatureRequest } from '../../services/masterAccounts';
import { loadCreatures } from '../../services/ordemCustomCreatures';

jest.mock('../../services/masterAccounts', () => ({ creatureRequest: jest.fn() }));

test('importa a ficha antiga com imagens e mantém a cópia local se a sincronização falhar', async () => {
  const key = 'ordem:criaturas:v1:legado';
  const draft = { id: 'custom-a', name: 'Eco', element: 'Morte', attacks: [], actions: [], extras: [],
    art: 'data:image/png;base64,AAAA', banner: 'data:image/png;base64,BBBB' };
  localStorage.setItem(key, JSON.stringify([draft]));
  creatureRequest.mockRejectedValueOnce(new Error('Sem rede'));
  await expect(loadCreatures('legado')).rejects.toThrow('Sem rede');
  expect(localStorage.getItem(key)).not.toBeNull();
  creatureRequest.mockResolvedValueOnce({ existente: true })
    .mockResolvedValueOnce({ criaturas: [], cursor: 'custom-0' })
    .mockResolvedValueOnce({ criaturas: [{ ...draft, name: 'Eco atualizado' }] });
  expect((await loadCreatures('legado'))[0].name).toBe('Eco atualizado');
  expect(creatureRequest).toHaveBeenCalledWith('legado', expect.objectContaining({
    body: expect.objectContaining({ importar: true, dados: expect.objectContaining({ art: draft.art, banner: draft.banner }) }),
  }));
  expect(localStorage.getItem(key)).toBeNull();
});

test('o mestre cria, consulta, edita e exclui a própria criatura sem alterar o catálogo de outra conta', async () => {
  const database = new Map();
  creatureRequest.mockImplementation(async (master, { method, body }) => {
    if (!method) return { criaturas: database.get(master) || [] };
    if (method === 'DELETE') database.delete(master);
    else database.set(master, [{ ...body.dados, id: body.id, versao: 'v1' }]);
    return { id: body.id, versao: 'v1' };
  });
  const panel = id => <OrdemThreats mestreId={id} podeEditarImagem={false} />;
  const { unmount } = render(panel('teste-a'));
  await waitFor(() => expect(screen.getByText('+ Nova criatura')).toBeEnabled());
  fireEvent.click(screen.getByText('+ Nova criatura'));
  const editor = within(screen.getByRole('dialog'));
  const fill = (label, value) => fireEvent.change(editor.getByLabelText(label), { target: { value } });
  fill('Nome da criatura', 'Eco do Limiar');
  fill('VD', '52');
  fill('Pontos de vida', '112');
  fill('Defesa', '23');
  fill('AGI', '3');
  fill('Enigma de Medo', 'Apague as luzes.');
  fireEvent.change(editor.getByRole('combobox', { name: 'Elemento' }), { target: { value: 'Energia' } });
  fireEvent.click(editor.getByText('+ Adicionar ataque'));
  fill('Nome', 'Pulso');
  fill('Dano', '2d6 Energia');
  fireEvent.click(editor.getByText('Salvar criatura'));
  const sheet = await screen.findByRole('region', { name: 'Detalhes da ameaça' });
  expect(sheet.querySelector('article')).toHaveAttribute('data-element', 'energia');
  expect(sheet).toHaveTextContent('Apague as luzes.');
  expect(within(sheet).getByRole('region', { name: 'Ataques' })).toHaveTextContent('2d6 Energia');
  expect(sheet).not.toHaveTextContent('Livro de regras');
  unmount();
  const other = render(panel('teste-b'));
  await waitFor(() => expect(screen.getByText('+ Nova criatura')).toBeEnabled());
  expect(screen.queryByText('Eco do Limiar')).toBeNull();
  other.unmount();
  render(panel('teste-a'));
  fireEvent.change(screen.getByRole('searchbox'), {target: {value: 'eco do limiar'}});
  const card = await screen.findByRole('button', { name: /Eco do Limiar/ });
  expect(card).toHaveTextContent('PV 112');
  fireEvent.click(card);
  fireEvent.click(screen.getByText('Editar criatura'));
  fireEvent.change(screen.getByLabelText('Nome da criatura'), { target: { value: 'Eco distante' } });
  fireEvent.click(screen.getByText('Salvar criatura'));
  await screen.findByRole('heading', { name: 'Eco distante' });
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  try {
    fireEvent.click(screen.getByText('Excluir criatura'));
    await waitFor(() => expect(screen.queryByText('Editar criatura')).toBeNull());
    expect(screen.getByText('49 ameaças')).toBeInTheDocument();
  } finally {
    confirm.mockRestore();
  }
}, 20000);

function openCreature(name) {
  render(<OrdemThreats podeEditarImagem={false} />);
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.getByRole('region', { name: 'Detalhes da ameaça' });
}

test('o card mostra o VD, os PV e a defesa da criatura antes de abrir a ficha', () => {
  render(<OrdemThreats podeEditarImagem={false} />);
  const card = screen.getByRole('button', { name: /Aniquilação/ });
  expect(card).toHaveTextContent('VD 380');
  expect(card).toHaveTextContent('PV 1200');
  expect(card).toHaveTextContent('Def 58');
  expect(screen.getByRole('button', { name: /Anomalia/ })).toHaveTextContent('Def —');
  expect(screen.queryByRole('region', { name: 'Detalhes da ameaça' })).not.toBeInTheDocument();
});

test('a ficha reúne nome e VD e distingue ataques das outras ações', () => {
  const sheet = openCreature(/Aniquilação/);
  const header = within(sheet).getByRole('heading', { name: 'Aniquilação' }).closest('header');
  expect(header).toHaveTextContent('VD380');
  expect(within(sheet).getByText('1200 | 600 machucado')).toBeInTheDocument();
  expect(within(sheet).getByRole('region', { name: 'Ataques' })).toHaveTextContent('GARRAS');
  expect(within(sheet).getByRole('region', { name: 'Ações e habilidades' })).toHaveTextContent('TEMPESTADE DE ESPINHOS');
  fireEvent.keyDown(sheet, { key: 'Escape' });
  expect(sheet).not.toBeInTheDocument();
});

test('separa os efeitos passivos do Carniçal sem perder as descrições', () => {
  const sheet = within(openCreature(/Carniçal Preto da Morte/));
  const first = sheet.getByText('FÍSICO PARANORMAL').closest('p');
  expect(first).toHaveTextContent('saltar o dobro do deslocamento normal');
  expect(first).not.toHaveTextContent('INSTINTO MORTAL');
  expect(sheet.getByText('CORPO FECHADO').closest('p')).toHaveTextContent('imunidade a dano balístico');
});
