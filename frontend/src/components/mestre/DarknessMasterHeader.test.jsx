import React, { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import DarknessMasterHeader from './DarknessMasterHeader';
import MasterRoster, { usePinnedSheets } from './MasterRoster';
import { masterSections } from '../../constants/masterSections';

const user = { id:'test-master', nome:'Mestre', papel:'proprietario' };
const sheets = ['Ana','Beto'].map(name => ({
  fichaId:name, personagem:{ name, version:1, attributes:{ pulso:2 }, integrity:12, hope:4, sanity:9 },
}));

function Dashboard({ open }) {
  const [area,setArea] = useState('inicio');
  const pins = usePinnedSheets(user);
  const roster = <MasterRoster sheets={sheets} pins={pins} open={open} preview={area === 'inicio'} showAll={() => setArea('fichas')}/>;
  return <DarknessMasterHeader usuario={user} areas={masterSections} area={area} onNavigate={setArea}
    agents={2} pending={1} preview={roster}>{area === 'fichas' && roster}</DarknessMasterHeader>;
}

const click = name => fireEvent.click(screen.getByRole('button',{ name }));
beforeEach(() => jest.spyOn(window, 'scrollTo').mockImplementation(() => {}));
afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});

test('fixa fichas sem abrir o dossiê, filtra a lista e mantém o atalho na visão geral', () => {
  const open = jest.fn();
  const view = render(<Dashboard open={open}/>);
  click('Ver todos');
  click('Lista');
  click('Fixar Ana');
  expect(open).not.toHaveBeenCalled();
  click('Fixados (1)');
  expect(screen.queryByRole('button',{name:'Abrir ficha de Beto'})).toBeNull();
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Beto'}});
  click('Limpar filtros');
  expect(screen.getByRole('button',{name:'Abrir ficha de Beto'})).toBeInTheDocument();
  view.unmount();
  render(<Dashboard open={open}/>);
  click('Abrir ficha de Ana');
  expect(open).toHaveBeenCalledWith(sheets[0]);
  click('Desafixar Ana');
  expect(screen.queryByRole('button',{name:'Abrir ficha de Ana'})).toBeNull();
});

test('mantém as notas ao trocar de área e limita o menu às ferramentas disponíveis', () => {
  render(<Dashboard/>);
  fireEvent.change(screen.getByRole('textbox'),{target:{value:'Investigar a torre'}});
  click('Abrir campanhas');
  click('Visão geral');
  expect(screen.getByRole('textbox')).toHaveValue('Investigar a torre');
  const nav = within(screen.getByRole('navigation',{name:'Ferramentas de Darkness'}));
  expect(nav.getByRole('button',{name:'Visão geral'})).toHaveAttribute('aria-current','page');
  expect(nav.getByRole('button',{name:'Solicitações 1'})).toBeInTheDocument();
});

