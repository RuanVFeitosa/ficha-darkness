import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DarknessSheetViewer from './DarknessSheetViewer';

const ficha = {
  espiralId:'1',
  personagem:{
    name:'Ana', attributes:{ pulso:3 }, resources:{ Atletismo:2 },
    inventory:'Mapa', abilities:'Observação', evolution:{ points:3, level:2 },
  },
};

beforeAll(() => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal() { this.open = true; },
    close() { this.open = false; },
  });
});

const click = name => fireEvent.click(screen.getByRole('button',{ name }));

test('mostra recursos e ajusta pontos sem apagar o restante da evolução', async () => {
  const save = jest.fn().mockResolvedValue(true);
  render(<DarknessSheetViewer ficha={ficha} onSalvar={save}/>);
  expect(screen.getByText('Grau 3')).toBeInTheDocument();
  expect(screen.getByRole('link',{name:'Abrir ficha completa'})).toHaveAttribute('href','/?sistema=espiral&ficha=1');
  click('Aumentar quantidade');
  click('Conceder');
  expect(save).toHaveBeenCalledWith({evolution:{points:5,level:2}});
  await waitFor(() => expect(screen.getByRole('button',{name:'Conceder'})).toBeEnabled());
  fireEvent.change(screen.getByRole('spinbutton'),{target:{value:'-8'}});
  click('Remover');
  expect(save).toHaveBeenLastCalledWith({evolution:{points:0,level:2}});
  await screen.findByRole('button',{name:'Remover'});
});

test('preserva rascunhos na troca de seção e na falha ao salvar', async () => {
  const save = jest.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
  render(<DarknessSheetViewer ficha={ficha} onSalvar={save}/>);
  click('Inventário 1');
  fireEvent.change(screen.getByPlaceholderText('Adicionar item'),{target:{value:'Corda'}});
  click('Habilidades 1');
  expect(screen.getByText('Observação')).toBeVisible();
  click('Inventário 1');
  click('Dar item');
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar');
  expect(screen.getByPlaceholderText('Adicionar item')).toHaveValue('Corda');
  click('Dar item');
  expect(save).toHaveBeenLastCalledWith({inventory:'Mapa\nCorda'});
  await waitFor(() => expect(screen.getByPlaceholderText('Adicionar item')).toHaveValue(''));
});

const change = (label,value) => fireEvent.change(screen.getByLabelText(label),{target:{value}});
const protocol = {...ficha,personagem:{...ficha.personagem,ruleset:'protocolo-darkness-v1',integrity:40,
  oppositionSkills:{Combate:{domainMax:3,domainRemaining:2,impulseMax:3,impulseRemaining:3,extra:true}}}};

test('edita domínio, impulso e treinamento sem cobrar evolução nem perder campos da perícia',async()=>{
  const save=jest.fn().mockResolvedValue(true);
  render(<DarknessSheetViewer ficha={protocol} onSalvar={save}/>);
  click('Editar ficha');
  click('Configurar Combate');
  click('Diminuir Domínio de Combate');
  click('Aumentar Domínio de Combate');
  change('Treinamento de Combate','4');
  change('Modalidade de Combate','Maximização');
  change('Dado de Impulso de Combate','8');
  click('Diminuir Impulso de Combate');
  click('Aumentar Limite de Domínio de Combate');
  change('Seção de edição','status');
  change('Pulso','1');
  change('Sanidade máxima','5');
  click('Salvar alterações');
  await screen.findByRole('button',{name:'Editar ficha'});
  const patch=save.mock.calls[0][0];
  expect(patch).toMatchObject({integrity:30,sanityMax:5,sanity:5,oppositionSkills:{
    Combate:{domainMax:5,domainRemaining:4,impulseMax:4,impulseRemaining:3,domain:'Maximização',domainCost:2,impulseSides:8,extra:true},
  }});
  expect(patch.evolution).toBeUndefined();
});

test('preserva o rascunho depois de falha e permite descartar sem gravar',async()=>{
  const save=jest.fn().mockResolvedValue(false);
  render(<DarknessSheetViewer ficha={protocol} onSalvar={save}/>);
  click('Editar ficha');
  click('Configurar Combate');
  change('Treinamento de Combate','0');
  expect(screen.getByLabelText('Domínio de Combate')).toHaveValue(0);
  click('Salvar alterações');
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Treinamento de Combate')).toHaveValue('0');
  click('Cancelar');
  click('Descartar');
  click('Editar ficha');
  click('Configurar Combate');
  expect(screen.getByLabelText('Treinamento de Combate')).toHaveValue('3');
  expect(save).toHaveBeenCalledTimes(1);
});

test('edita graus antigos, inventário estruturado e identidade em um salvamento',async()=>{
  const save=jest.fn().mockResolvedValue(true);
  const data={...ficha,personagem:{...ficha.personagem,inventoryItems:[{name:'Mapa',id:'map',quantity:2}]}};
  render(<DarknessSheetViewer ficha={data} onSalvar={save}/>);
  click('Editar ficha');
  click('Configurar Combate');
  change('Seção de edição','resources');
  change('Atletismo','4');
  change('Seção de edição','profile');
  change('Nome','Bia');
  change('Seção de edição','gear');
  fireEvent.click(screen.getByText('Mapa',{selector:'summary'}));
  fireEvent.change(screen.getAllByLabelText('Nome')[0],{target:{value:'Carta'}});
  click('Salvar alterações');
  await screen.findByRole('button',{name:'Editar ficha'});
  expect(save.mock.calls[0][0]).toMatchObject({name:'Bia',resources:{Atletismo:4},inventory:'Carta',inventoryItems:[{id:'map',name:'Carta',quantity:2}]});
});


test('mostra as doze perícias e abre a edição diretamente pelas marcas do resumo',async()=>{
  const save=jest.fn().mockResolvedValue(true);
  render(<DarknessSheetViewer ficha={protocol} onSalvar={save}/>);
  expect(screen.getAllByRole('button',{name:/^Configurar /})).toHaveLength(12);
  expect(screen.getByText('◇8')).toBeInTheDocument();
  click('Domínio de Combate · 2 pontos');
  expect(screen.getByLabelText('Domínio de Combate')).toHaveValue(1);
  click('Impulso de Combate · 3 pontos');
  change('Seção de edição','status');
  change('Pulso','4');
  expect(screen.getByText('⬟10')).toBeInTheDocument();
  click('Salvar alterações');
  await screen.findByRole('button',{name:'Editar ficha'});
  expect(save.mock.calls[0][0]).toMatchObject({attributes:{pulso:4},oppositionSkills:{Combate:{domainRemaining:1,impulseRemaining:2}}});
});
