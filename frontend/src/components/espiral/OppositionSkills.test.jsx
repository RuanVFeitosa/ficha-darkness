import React,{useState} from 'react';
import {render,screen,fireEvent,within} from '@testing-library/react';
import OppositionSkills from './OppositionSkills';
function Sheet(){const [sheet,setSheet]=useState({sanity:10,oppositionSkills:{Combate:{domainMax:5,domainRemaining:4,impulseMax:5,impulseRemaining:4}}});return <><OppositionSkills sheet={sheet} setSheet={setSheet} onRoll={()=>{}}/><output data-testid="sheet">{JSON.stringify(sheet)}</output></>;}
test('linhas compactas mantêm reservas clicáveis e configuração recolhida',()=>{render(<Sheet/>);expect(screen.queryByLabelText('Proficiência de Combate')).not.toBeInTheDocument();expect(screen.getByRole('group',{name:'Domínio de Combate: 4/5'})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Domínio de Combate · 4 pontos'}));expect(JSON.parse(screen.getByTestId('sheet').textContent).oppositionSkills.Combate.domainRemaining).toBe(3);expect(JSON.parse(screen.getByTestId('sheet').textContent).oppositionSkills.Combate.impulseRemaining).toBe(4);fireEvent.click(screen.getByRole('button',{name:'Configurar Combate'}));expect(screen.getByLabelText('Proficiência de Combate')).toBeInTheDocument();fireEvent.change(screen.getByLabelText('Proficiência de Combate'),{target:{value:'3'}});expect(JSON.parse(screen.getByTestId('sheet').textContent).oppositionSkills.Combate).toMatchObject({domainMax:3,impulseMax:3,domainRemaining:1,impulseRemaining:2});});

test('mostra cinco marcas de Domínio e apenas os dados da reserva de Impulso',()=>{
 render(<Sheet/>);
 const domain=screen.getByRole('group',{name:'Domínio de Combate: 4/5'});
 expect(within(domain).getAllByRole('button')).toHaveLength(5);
 const row=domain.closest('.pd-skill-row-main');
 expect(within(row).getAllByRole('img')).toHaveLength(5);
});

test.each([4,6,8,10,12])('marcadores de Impulso seguem a categoria d%s e mantêm o controle de usos',sides=>{render(<Sheet/>);fireEvent.click(screen.getByRole('button',{name:'Configurar Combate'}));fireEvent.change(screen.getByLabelText('Categoria de Impulso · Combate'),{target:{value:String(sides)}});const reserve=screen.getByRole('group',{name:'Impulso de Combate: 4/5'});expect(within(reserve).getAllByRole('img',{name:'Dado de '+sides+' faces'})).toHaveLength(5);fireEvent.click(within(reserve).getByRole('button',{name:'Impulso de Combate · 4 pontos'}));expect(JSON.parse(screen.getByTestId('sheet').textContent).oppositionSkills.Combate).toMatchObject({impulseSides:sides,impulseRemaining:3,domainRemaining:4});});

test('Pressão oferece um dado a perícias sem reserva ou com Impulso esgotado', () => {
 const onRoll = jest.fn();
 render(<OppositionSkills sheet={{oppositionPressure:{intensity:8},oppositionSkills:{
  Combate:{impulseMax:2,impulseRemaining:0}, Técnica:{impulseMax:2,impulseRemaining:1}
 }}} onRoll={onRoll}/>);
 fireEvent.click(screen.getByRole('button',{name:'Rolar Combate com Pressão d8'}));
 expect(onRoll).toHaveBeenCalledWith('Combate');
 expect(screen.getByRole('button',{name:'Rolar Atletismo com Pressão d8'})).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Rolar Técnica com Pressão d8'})).toBeNull();
 expect(screen.getByRole('group',{name:'Impulso de Técnica: 1/2'})).toBeInTheDocument();
});
