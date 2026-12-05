import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import MasterAccounts from './MasterAccounts';
import PainelMestreOrdem from '../../pages/PainelMestreOrdem';
import { listarUsuarios } from '../../services/masterAccounts';
jest.mock('../../services/masterAccounts', () => ({ listarUsuarios: jest.fn() }));
jest.mock('./OrdemMasterTools', () => () => <p>Ferramentas de Ordem</p>);
jest.mock('../campanha/CampanhaDashboard', () => () => <p>Campanhas</p>);
const owner = {nome:'Proprietário',papel:'proprietario'};
beforeEach(() => {
  window.history.replaceState({},'', '/?mestre=1');
  listarUsuarios.mockReset().mockImplementation(async group => ({usuarios:[{id:group,nome:group==='mestres'?'Mestre Bianca':'Jogadora Ana',papel:group==='mestres'?'mestre':'jogador'}],mais:false}));
});
test.each(['darkness','ordem'])('embeds the owner directory using the %s theme without a second dashboard shell', async sistema => {
  const {container} = render(<MasterAccounts usuarioMestre={owner} embedded sistema={sistema}/>);
  expect(await screen.findByText('Jogadora Ana')).toBeInTheDocument();
  expect(container.querySelector('.master-accounts-embedded')).toHaveAttribute('data-system',sistema);
  expect(screen.queryByRole('navigation',{name:'Navegação do proprietário'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Mestres'}));
  expect(await screen.findByText('Mestre Bianca')).toBeInTheDocument();
  expect(window.location.search).toBe('?mestre=1');
});
test('does not render or request the directory for a regular master', () => {
  render(<MasterAccounts usuarioMestre={{nome:'Mestre',papel:'mestre'}} embedded/>);
  expect(screen.queryByRole('heading',{name:'Dashboard Master'})).toBeNull();
  expect(listarUsuarios).not.toHaveBeenCalled();
});
test('opens Master in the standard Ordem panel and hides the tab from regular masters', async () => {
  render(<PainelMestreOrdem usuario={owner}/>);
  fireEvent.click(screen.getByRole('button',{name:'Dashboard Master'}));
  expect(await screen.findByText('Jogadora Ana')).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Dashboard Master'})).toHaveAttribute('aria-current','page');
  cleanup();
  render(<PainelMestreOrdem usuario={{nome:'Mestre',papel:'mestre'}}/>);
  expect(screen.queryByRole('button',{name:'Dashboard Master'})).toBeNull();
});
test('opens the owner tab directly for Ordem without losing the system context', async () => {
  window.history.replaceState({},'', '/?mestre=1&sistema=ordem&aba=master');
  render(<PainelMestreOrdem usuario={owner}/>);
  expect(await screen.findByRole('heading',{name:'Dashboard Master'})).toBeInTheDocument();
  expect(screen.getByRole('region',{name:'Dashboard Master'})).toHaveAttribute('data-system','ordem');
});
