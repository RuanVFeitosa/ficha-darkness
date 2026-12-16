import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import OppositionRoll,{OppositionResult} from './OppositionRoll';
import {rollOppositionSide} from '../../utils/opposition';
const sheet={attributes:{pulso:3,sentido:2},pavor:{active:true,sides:10},oppositionSkills:{Investigação:{domain:'Compreensão',domainMax:2,domainRemaining:2,impulseMax:2,impulseRemaining:2,impulseSides:8}}};
test('preparação do jogador não oferece nem rola Oposição e Tensão',()=>{const done=jest.fn();render(<OppositionRoll attributes={sheet.attributes} label="Teste" onResolve={done}/>);expect(screen.queryByLabelText('Dado de Oposição')).toBeNull();expect(screen.queryByLabelText('Dado de Tensão')).toBeNull();fireEvent.change(screen.getByLabelText('Fonte do Impulso'),{target:{value:'circumstance'}});fireEvent.change(screen.getByLabelText('Dado de Impulso'),{target:{value:'8'}});const spy=jest.spyOn(Math,'random').mockReturnValue(.5);fireEvent.click(screen.getByText('Rolar meus dados'));expect(spy).toHaveBeenCalledTimes(2);spy.mockRestore();expect(done.mock.calls[0][0]).toMatchObject({side:'player',pendingOpposition:true,oppositionTotal:null,margin:null});expect(done.mock.calls[0][0].oppositionDice.map(d=>d.key)).toEqual(['capacity','impulse']);});
test('Compreensão envia ajuste ao Mestre, sem rolar pelo outro lado',()=>{const done=jest.fn();render(<OppositionRoll sheet={sheet} skillName="Investigação" attributes={sheet.attributes} label="Investigação" onResolve={done}/>);fireEvent.click(screen.getByLabelText('Compreensão confirmada pelo Mestre'));fireEvent.click(screen.getByText('Rolar meus dados'));expect(done.mock.calls[0][0]).toMatchObject({domainApplied:'Compreensão',spendDomain:true,oppositionAdjustment:-1});expect(done.mock.calls[0][0].oppositionDice).toHaveLength(1);});
test('Compreensão exige tarefa ambiental',()=>{render(<OppositionRoll sheet={sheet} skillName="Investigação" attributes={sheet.attributes} label="Teste" onResolve={()=>{}}/>);fireEvent.click(screen.getByLabelText('É uma tarefa ambiental'));expect(screen.getByLabelText('Compreensão confirmada pelo Mestre')).toBeDisabled();});
test('Pressão compara somente os dois resultados naturais do jogador',()=>{const done=jest.fn();render(<OppositionRoll sheet={sheet} attributes={sheet.attributes} label="Teste" onResolve={done}/>);fireEvent.change(screen.getByLabelText('Fonte do Impulso'),{target:{value:'pressure'}});fireEvent.change(screen.getByLabelText('Dado de Impulso'),{target:{value:'12'}});const spy=jest.spyOn(Math,'random').mockReturnValueOnce(0).mockReturnValueOnce(.99);fireEvent.click(screen.getByText('Rolar meus dados'));spy.mockRestore();expect(done.mock.calls[0][0]).toMatchObject({pressureConflict:true,originalCapacity:1,spendImpulse:false,pendingOpposition:true});expect(done.mock.calls[0][0].oppositionDice).toHaveLength(2);});
test('Esquiva usa dois dados de Sentido e nenhuma Oposição',()=>{const done=jest.fn();render(<OppositionRoll sheet={sheet} attributes={sheet.attributes} label="Esquiva" onResolve={done}/>);fireEvent.change(screen.getByLabelText('Abordagem'),{target:{value:'dodge'}});fireEvent.click(screen.getByText('Rolar meus dados'));expect(done.mock.calls[0][0].oppositionDice.map(d=>d.sides)).toEqual([6,6]);expect(done.mock.calls[0][0].spendImpulse).toBe(false);});
test('Mestre rola só Oposição e Tensão',()=>{const done=jest.fn();render(<OppositionRoll side="opposition" label="Oposição" onResolve={done}/>);fireEvent.change(screen.getByLabelText('Dado de Tensão'),{target:{value:'4'}});fireEvent.click(screen.getByText('Rolar Oposição'));expect(done.mock.calls[0][0].oppositionDice.map(d=>d.key)).toEqual(['opposition','tension']);expect(done.mock.calls[0][0].playerTotal).toBeNull();});
test('resultado unilateral mostra soma, sem declarar sucesso nem inventar oposição',()=>{const r=rollOppositionSide({capacity:{sides:6,value:3}});render(<OppositionResult result={r} rolling={false}/>);expect(screen.getByRole('status')).toHaveTextContent('Sua soma3');expect(screen.queryByText('Sucesso')).toBeNull();expect(screen.queryByText('Falha')).toBeNull();});

test('atributo escolhido nos cartões determina a Capacidade rolada', () => {
 const onResolve = jest.fn();
 render(<OppositionRoll attributes={{pulso: 3, razao: 5, sentido: 2, voz: 1}} label="Combate" onResolve={onResolve}/>);
 fireEvent.click(screen.getByRole('radio', {name: 'Razão · d12'}));
 expect(screen.getByRole('radio', {name: 'Razão · d12'})).toBeChecked();
 fireEvent.click(screen.getByRole('button', {name: 'Rolar meus dados'}));
 expect(onResolve).toHaveBeenCalledWith(expect.objectContaining({
  attribute: 'razao',
  oppositionDice: [expect.objectContaining({key: 'capacity', sides: 12})],
 }));
});

test('perícia sem Impulso usa a Pressão ativa sem gastar reserva', () => {
 const onResolve = jest.fn();
 render(<OppositionRoll sheet={{...sheet, oppositionPressure: {intensity: 10}}}
  skillName="Combate" attributes={sheet.attributes} label="Combate" onResolve={onResolve}/>);
 expect(screen.getByLabelText('Fonte do Impulso')).toHaveValue('pressure');
 fireEvent.click(screen.getByRole('button', {name:'Rolar meus dados'}));
 expect(onResolve).toHaveBeenCalledWith(expect.objectContaining({
  spendImpulse: false, impulseSource: 'pressure',
  oppositionDice: expect.arrayContaining([expect.objectContaining({key:'impulse', sides:10})]),
 }));
});
