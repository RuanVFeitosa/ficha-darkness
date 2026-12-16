import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { OrdemHeader, OrdemMasterDock, OrdemPlayerDock, OrdemPlayerSheet, OrdemShield } from './OrdemTabletop';

test('o dossiê abre o vínculo de Ordem mesmo sem ficha no catálogo genérico', () => {
  const onSelect = jest.fn();
  render(<OrdemPlayerSheet selectedId="ordem:lia" onSelect={onSelect} members={[
    { ficha_id: 'ordem:lia', nome: 'Lia' },
    { ficha_id: 'ordem:rui', nome: 'Rui' },
    { ficha_id: 'espiral:jo', nome: 'Jô' },
  ]} />);

  expect(screen.getByTitle('Ficha de Lia')).toHaveAttribute('src', '/?ordem=1&agente=lia&embed=mesa');
  expect(screen.queryByRole('option', { name: 'Jô' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Ficha vinculada' }), { target: { value: 'ordem:rui' } });
  expect(onSelect).toHaveBeenCalledWith('ordem:rui');
});

test('o escudo resolve um teste de Ordem e abre cenas na própria mesa', () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.9);
  try {
    render(<OrdemShield campaign={{ membros: [], cenaAtiva: { nome: 'Arquivo' } }}
      renderTool={tool => <p>Controle de {tool}</p>} />);

    expect(screen.getByRole('heading', { name: 'Arquivo' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Rolar' }));
    expect(screen.getByRole('status', { name: 'Resultado do teste privado' })).toHaveTextContent('Sucesso · 19');
    fireEvent.click(screen.getByRole('button', { name: 'Cenas e mapas' }));
    expect(screen.getByText('Controle de scenes')).toBeVisible();
  } finally {
    random.mockRestore();
  }
});

const operation = { codigo: 'ORDEM1', nome: 'Aurora', modo: 'mapa', membros: [] };

test('a barra da operação preserva o retorno do agente e reserva controles ao mestre', () => {
  const changeMode = jest.fn(), toggleLight = jest.fn();
  const { rerender } = render(<OrdemHeader campaign={operation} memberId="ordem:lia" scene={{ nome: 'Arquivo' }} />);
  expect(screen.getByRole('link')).toHaveAttribute('href', '/?ordem=1&agente=lia');
  expect(screen.getByText('Arquivo')).toBeVisible();
  expect(screen.queryByRole('navigation')).toBeNull();
  rerender(<OrdemHeader campaign={operation} master canLight changeMode={changeMode} toggleLight={toggleLight} />);
  expect(screen.getByRole('link')).toHaveAttribute('href', '/?mestre=1&sistema=ordem');
  expect(screen.getByRole('button', { name: 'Mapa' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Cena' }));
  fireEvent.click(screen.getByRole('button', { name: 'Iluminação' }));
  expect(changeMode).toHaveBeenCalledWith('cena');
  expect(toggleLight).toHaveBeenCalledTimes(1);
});

test('atalho de evidências abre diretamente a aba do escudo e permite voltar à operação', () => {
  const openTool = jest.fn();
  const { rerender } = render(<OrdemMasterDock openTool={openTool} />);
  fireEvent.click(screen.getByRole('button', { name: 'Evidências' }));
  expect(openTool).toHaveBeenCalledWith('documents');
  rerender(<OrdemShield initialTool="documents" campaign={operation} renderTool={id => <p>{id}</p>} />);
  expect(screen.getByText('documents')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Operação' }));
  expect(screen.getByText('documents')).not.toBeVisible();
  expect(screen.getByText('Teste privado')).toBeVisible();
});

test('o jogador só recebe o atalho de evidências quando disponíveis', () => {
  const toggle = jest.fn();
  const { rerender } = render(<OrdemPlayerDock onToggle={toggle} />);
  expect(screen.queryByText('Evidências')).toBeNull();
  rerender(<OrdemPlayerDock documentsVisible evidenceCount={2} onToggle={toggle} />);
  fireEvent.click(screen.getByRole('button', { name: /Evidências 2/ }));
  expect(toggle).toHaveBeenCalledWith('documentos');
});
