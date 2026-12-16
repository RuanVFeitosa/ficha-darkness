import { freshProtocolSheet } from '../data/protocoloDarkness';
import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import TransformacaoEspiral from './transformacaoEspiral';
import { freshSheet } from '../data/espiral';
import { buscarFichaEspiral, salvarFichaEspiral } from '../services/espiralApi';
jest.mock('../services/espiralApi',()=>({buscarFichaEspiral:jest.fn(),salvarFichaEspiral:jest.fn()}));

const key='espiral:sheet:v1:1234';
afterEach(()=>jest.restoreAllMocks());

function simulateFullCache() {
  const write = Storage.prototype.setItem;
  jest.spyOn(Storage.prototype,'setItem').mockImplementation(function(name,value) {
    if (name === key) throw new DOMException('Sem espaço', 'QuotaExceededError');
    return write.call(this,name,value);
  });
}

test('cache cheio permite evoluir atributo, perícia e habilidade e reabrir pelo servidor', async()=>{
  let remote={...freshProtocolSheet(),name:'Teste',attributes:{pulso:3,razao:3,sentido:2,voz:2},
    evolution:{points:10,abilities:[]},oppositionSkills:{Combate:{domainMax:2,domainRemaining:2}}};
  localStorage.setItem(key,JSON.stringify(remote));
  simulateFullCache();
  buscarFichaEspiral.mockImplementation(async()=>remote);
  salvarFichaEspiral.mockImplementation(async(id,next)=>{remote=next;return next;});
  const view=render(<TransformacaoEspiral/>);
  fireEvent.click(screen.getByRole('button',{name:'02 Atributos'}));
  const advance=screen.getByRole('button',{name:'Evoluir Pulso para o estágio 4'});
  await waitFor(()=>expect(advance).toBeEnabled());
  fireEvent.click(advance);
  await screen.findByText(/Salvo no servidor/);
  expect(remote.attributes.pulso).toBe(4);
  expect(remote.evolution.points).toBe(5);
  fireEvent.click(screen.getByRole('button',{name:'01 Perícias'}));
  fireEvent.click(screen.getByRole('button',{name:/Aumentar Reserva de Domínio de Combate/}));
  await screen.findByText(/Salvo no servidor/);
  expect(remote.oppositionSkills.Combate.domainMax).toBe(3);
  await purchase();
  await screen.findByText(/Salvo no servidor/);
  expect(remote.evolution.points).toBe(1);
  expect(remote.evolution.abilities[0].name).toBe('Golpe Calculado');
  expect(salvarFichaEspiral).toHaveBeenCalledTimes(3);
  expect(localStorage.getItem('espiral:pending:1234')).toBeNull();
  view.unmount();
  render(<TransformacaoEspiral/>);
  fireEvent.click(screen.getByRole('button',{name:'02 Atributos'}));
  expect(await screen.findByRole('button',{name:'Evoluir Pulso para o estágio 5'})).toBeDisabled();
});

test('sem espaço e sem rede mantém a ficha e o saldo anteriores',async()=>{
  const sheet={...freshSheet(),name:'Teste',evolution:{points:3,abilities:[]}};
  localStorage.setItem(key,JSON.stringify(sheet));
  simulateFullCache();
  buscarFichaEspiral.mockResolvedValue(sheet);
  salvarFichaEspiral.mockRejectedValue(new Error('Sem rede'));
  render(<TransformacaoEspiral/>);
  await purchase();
  await screen.findByText(/nem confirmar o avanço/);
  expect(screen.getByRole('button',{name:/Adquirir · 3 pontos/})).toBeEnabled();
  expect(localStorage.getItem('espiral:pending:1234')).toBeNull();
  expect(JSON.parse(localStorage.getItem(key)).evolution).toEqual(sheet.evolution);
});
beforeEach(()=>{
 localStorage.clear();jest.clearAllMocks();
 window.history.replaceState({},'','/?sistema=espiral&transformacao=1&ficha=1234');
});

test('atributos mostram estágio, próximo dado e custo; avançar desconta somente o valor indicado', async () => {
 const sheet={...freshSheet(),attributes:{pulso:4,razao:3,sentido:3,voz:3},evolution:{points:6,abilities:[]}};
 buscarFichaEspiral.mockResolvedValue(sheet);
 salvarFichaEspiral.mockImplementation(async(id,next)=>next);
 render(<TransformacaoEspiral/>);
 await waitFor(()=>expect(buscarFichaEspiral).toHaveBeenCalled());
 fireEvent.click(screen.getByRole('button',{name:'02 Atributos'}));
 const card=screen.getByRole('article',{name:'Pulso'});
 expect(within(card).getByText('Vigoroso')).toBeInTheDocument();
 expect(within(card).getByText('Imponente')).toBeInTheDocument();
 expect(within(card).getAllByRole('img', {name:'Dado de 12 faces'})).toHaveLength(1);
 const advance=within(card).getByRole('button',{name:'Evoluir Pulso para o estágio 5'});
 await waitFor(()=>expect(advance).toBeEnabled());
 fireEvent.click(advance);
 await waitFor(()=>expect(salvarFichaEspiral).toHaveBeenCalledWith('1234',expect.objectContaining({attributes:expect.objectContaining({pulso:5}),evolution:expect.objectContaining({points:0})})));
 expect(within(card).getByRole('button',{name:'Pulso: estágio máximo'})).toBeDisabled();
 expect(screen.getAllByText('Faltam 5 pontos de evolução.')).toHaveLength(3);
});
async function purchase() {
 fireEvent.click(screen.getByRole('button',{name:'03 Habilidades'}));
 fireEvent.click(screen.getByRole('button',{name:/Golpe Calculado/}));
 const button=screen.getByRole('button',{name:/Adquirir · 3 pontos/});
 await waitFor(()=>expect(button).toBeEnabled());
 fireEvent.click(button);
}

test('reduzir devolve o custo do estágio e recomprar não gera pontos adicionais', async () => {
 const sheet={...freshSheet(),attributes:{pulso:4,razao:1,sentido:1,voz:1},evolution:{points:0,abilities:[]}};
 buscarFichaEspiral.mockResolvedValue(sheet);
 salvarFichaEspiral.mockImplementation(async(id,next)=>next);
 render(<TransformacaoEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'02 Atributos'}));
 const reduce=screen.getByRole('button',{name:'Diminuir Pulso'});
 await waitFor(()=>expect(reduce).toBeEnabled());
 expect(reduce).toHaveTextContent('+5 pontos');
 expect(screen.getByRole('button',{name:'Diminuir Razão'})).toBeDisabled();
 fireEvent.click(reduce);
 await screen.findByText('Pulso reduzido para o Estágio 3. Você recebeu 5 pontos de evolução.');
 expect(JSON.parse(localStorage.getItem(key))).toMatchObject({attributes:{pulso:3},evolution:{points:5}});
 fireEvent.click(screen.getByRole('button',{name:'Evoluir Pulso para o estágio 4'}));
 await screen.findByText('Pulso avançou para o Estágio 4.');
 expect(JSON.parse(localStorage.getItem(key))).toMatchObject({attributes:{pulso:4},evolution:{points:0}});
});

test('redução sem rede mantém os pontos e o atributo salvos localmente', async () => {
 buscarFichaEspiral.mockResolvedValue({...freshSheet(),attributes:{pulso:2,razao:1,sentido:1,voz:1},evolution:{points:1,abilities:[]}});
 salvarFichaEspiral.mockRejectedValue(new Error('Sem rede'));
 render(<TransformacaoEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'02 Atributos'}));
 const reduce=screen.getByRole('button',{name:'Diminuir Pulso'});
 await waitFor(()=>expect(reduce).toBeEnabled());
 fireEvent.click(reduce);
 await screen.findByText(/A sincronização está pendente/);
 expect(JSON.parse(localStorage.getItem(key))).toMatchObject({attributes:{pulso:1},evolution:{points:4}});
 expect(screen.getByRole('button',{name:'Diminuir Pulso'})).toBeDisabled();
 expect(localStorage.getItem('espiral:pending:1234')).toBe('1');
});
test('compra usa saldo atual do servidor, desconta pontos e persiste habilidade ao reabrir',async()=>{
 let remote={...freshSheet(),name:'Maya',evolution:{points:6,abilities:[]}};
 localStorage.setItem(key,JSON.stringify({...remote,evolution:{points:12,abilities:[]}}));
 buscarFichaEspiral.mockImplementation(async()=>remote);
 salvarFichaEspiral.mockImplementation(async(id,sheet)=>{remote=sheet;return sheet;});
 const view=render(<TransformacaoEspiral/>);
 await purchase();
 await screen.findByText('Golpe Calculado foi incorporada ao arquivo.');
 expect(salvarFichaEspiral).toHaveBeenCalledWith('1234',expect.objectContaining({evolution:{points:3,abilities:[{id:'Ofensiva:Golpe Calculado',name:'Golpe Calculado',category:'Ofensiva',level:1}]}}));
 expect(JSON.parse(localStorage.getItem(key)).evolution).toEqual(remote.evolution);
 expect(localStorage.getItem('espiral:pending:1234')).toBeNull();
 view.unmount();render(<TransformacaoEspiral/>);
 fireEvent.click(screen.getByRole('button',{name:'03 Habilidades'}));
 fireEvent.click(screen.getByRole('button',{name:/01 Golpe Calculado/}));
 expect(screen.queryByRole('button',{name:/Adquirir · 3 pontos/})).not.toBeInTheDocument();
 expect(remote.evolution.points).toBe(3);
});
test('falha na rede preserva compra e saldo local e marca sincronização pendente',async()=>{
 const sheet={...freshSheet(),name:'Maya',evolution:{points:3,abilities:[]}};
 localStorage.setItem(key,JSON.stringify(sheet));
 buscarFichaEspiral.mockResolvedValue(sheet);
 salvarFichaEspiral.mockRejectedValue(new Error('Sem rede'));
 render(<TransformacaoEspiral/>);
 await purchase();
 await screen.findByText(/A sincronização está pendente/);
 const saved=JSON.parse(localStorage.getItem(key));
 expect(saved.evolution.points).toBe(0);
 expect(saved.evolution.abilities[0].name).toBe('Golpe Calculado');
 expect(localStorage.getItem('espiral:pending:1234')).toBe('1');
});

test('evolui perícias com PT, mantém usos gastos e persiste as compras na ficha', async () => {
  const sheet = {...freshProtocolSheet(), evolution:{points:13, abilities:[]},
    oppositionSkills:{Combate:{domainMax:2,domainRemaining:1,impulseMax:3,impulseRemaining:1}}};
  buscarFichaEspiral.mockResolvedValue(sheet);
  salvarFichaEspiral.mockImplementation(async (id,next)=>next);
  const view=render(<TransformacaoEspiral/>);
  fireEvent.click(await screen.findByRole('button',{name:'01 Perícias'}));
  const card=within(screen.getByRole('article',{name:'Combate'}));
  expect(card.getByRole('img',{name:'Dado de 4 faces'})).toBeVisible();
  expect(card.getByRole('img',{name:'Dado de 6 faces'})).toBeVisible();
  const read=()=>JSON.parse(localStorage.getItem(key));
  async function buy(name, balance) {
    const button=card.getByRole('button',{name});
    await waitFor(()=>expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(()=>expect(localStorage.getItem('espiral:pending:1234')).toBeNull());
    expect(read().evolution.points).toBe(balance);
  }
  await buy(/Aumentar Reserva de Domínio/,12);
  await buy(/Aumentar Reserva de Impulso/,11);
  for (const [die,cost,balance] of [[6,1,10],[8,2,8],[10,3,5],[12,4,1]]) {
    await buy('Evoluir Combate para D'+die+' por '+cost+' PT',balance);
    expect(read().oppositionSkills.Combate).toMatchObject({domainMax:3,domainRemaining:2,impulseMax:4,impulseRemaining:2,impulseSides:die});
  }
  expect(card.getByRole('button',{name:'Combate em D12'})).toBeDisabled();
  expect(card.getByRole('img',{name:'Dado de 12 faces'})).toBeVisible();
  expect(card.getByRole('button',{name:/Trocar modalidade/})).toBeDisabled();
  fireEvent.change(card.getByRole('combobox'),{target:{value:'Maximização'}});
  expect(card.getByText('2 Domínios por uso')).toBeInTheDocument();
  await buy(/Trocar modalidade/,0);
  expect(read().oppositionSkills.Combate).toMatchObject({domain:'Maximização',domainCost:2});
  expect(card.getByRole('button',{name:/Aumentar Reserva de Domínio/})).toBeDisabled();
  expect(salvarFichaEspiral).toHaveBeenCalledTimes(7);
  view.unmount();
  buscarFichaEspiral.mockResolvedValue(null);
  render(<TransformacaoEspiral/>);
  fireEvent.click(await screen.findByRole('button',{name:'01 Perícias'}));
  expect(screen.getByLabelText('Modalidade de Domínio de Combate')).toHaveValue('Maximização');
});
