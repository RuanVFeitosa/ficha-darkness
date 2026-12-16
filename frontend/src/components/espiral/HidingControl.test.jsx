import React from 'react';
import {render,screen,fireEvent,within} from '@testing-library/react';
import HidingControl from './HidingControl';
test('usa dois dados de Pulso e permite circunstâncias até seis',()=>{
 const onRoll=jest.fn();render(<HidingControl sheet={{attributes:{pulso:4}}} onRoll={onRoll}/>);
 expect(within(screen.getByText('2 ×')).getByRole('img', {name: 'Dado de 10 faces'})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Se esconder',exact:true}));expect(onRoll).toHaveBeenLastCalledWith(2);
 const add=screen.getByRole('button',{name:'Adicionar dado de circunstância de ocultação'});for(let i=0;i<4;i++)fireEvent.click(add);
 expect(within(screen.getByText('6 ×')).getByRole('img', {name: 'Dado de 10 faces'})).toBeInTheDocument();expect(add).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Se esconder',exact:true}));expect(onRoll).toHaveBeenLastCalledWith(6);
});
test('resultados salvos conservam o dado original após mudar Pulso',()=>{
 const onClear=jest.fn();render(<HidingControl sheet={{attributes:{pulso:5},hidingRoll:{dice:[3,8],sides:8,pressure:[]}}} onClear={onClear}/>);
 expect(within(screen.getByText('2 ×')).getByRole('img', {name: 'Dado de 12 faces'})).toBeInTheDocument();expect(screen.getByRole('img',{name:'d8: 3'})).toBeInTheDocument();expect(screen.getByRole('img',{name:'d8: 8'})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Limpar ocultação salva'}));expect(onClear).toHaveBeenCalledTimes(1);
});
