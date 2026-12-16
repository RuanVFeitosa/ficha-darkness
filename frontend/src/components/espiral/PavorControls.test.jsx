import React, {useState} from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import PressureControls from './PavorControls';

test.each([4,6,8,10,12])('permite iniciar em d%s sem gastar Esperança e mantém a escolha ao salvar cores',sides=>{
 function Sheet(){const [sheet,setSheet]=useState({hope:2,oppositionPressure:{intensity:0}});return <><PressureControls sheet={sheet} setSheet={setSheet} rolling={false}/><div data-testid="state">{JSON.stringify(sheet)}</div></>;}
 render(<Sheet/>);
 fireEvent.click(screen.getByRole('button',{name:`Pressão d${sides}`,exact:true}));
 fireEvent.click(screen.getByRole('button',{name:'Salvar e ativar Pressão'}));
 expect(JSON.parse(screen.getByTestId('state').textContent)).toMatchObject({hope:2,oppositionPressure:{intensity:sides}});
 fireEvent.click(screen.getByRole('button',{name:'Encerrar Pressão'}));
 fireEvent.click(screen.getByRole('button',{name:`Pressão d${sides}`,exact:true}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(JSON.parse(screen.getByTestId('state').textContent).oppositionPressure.intensity).toBe(sides);
});

test('primeira ativação escolhe cores e as mantém ao encerrar e reativar',()=>{
  function Sheet(){const [sheet,setSheet]=useState({hope:10,oppositionPressure:{intensity:0}});return <><PressureControls sheet={sheet} setSheet={setSheet} rolling={false}/><output data-testid="sheet">{JSON.stringify(sheet)}</output></>;}
  render(<Sheet/>);
  fireEvent.click(screen.getByRole('button',{name:'Ativar Pressão'}));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Cor dos dados'),{target:{value:'#2266aa'}});
  fireEvent.click(screen.getByText('Salvar e ativar Pressão'));
  expect(JSON.parse(screen.getByTestId('sheet').textContent).oppositionPressure).toEqual({intensity:6,colors:{primary:'#2266aa',glow:'#e14d43'}});
  fireEvent.click(screen.getByText('Encerrar Pressão'));
  fireEvent.click(screen.getByRole('button',{name:'Ativar Pressão'}));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(JSON.parse(screen.getByTestId('sheet').textContent).oppositionPressure.colors.primary).toBe('#2266aa');
});

test('redução narrativa altera o Impulso sem gastar Esperança',()=>{
 function Sheet(){const [sheet,setSheet]=useState({hope:0,oppositionPressure:{intensity:12,colors:{primary:'#db5b52',glow:'#e14d43'}}});return <><PressureControls sheet={sheet} setSheet={setSheet} rolling={false}/><div data-testid="state">{JSON.stringify(sheet)}</div></>;}
 render(<Sheet/>);
 expect(screen.getByRole('button',{name:'Pressão d4 · reduzir narrativamente'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Pressão d8 · reduzir narrativamente'}));
 expect(JSON.parse(screen.getByTestId('state').textContent)).toMatchObject({hope:0,oppositionPressure:{intensity:8}});
 fireEvent.click(screen.getByRole('button',{name:'Reduzir Pressão narrativamente'}));
 expect(JSON.parse(screen.getByTestId('state').textContent)).toMatchObject({hope:0,oppositionPressure:{intensity:6}});
 expect(screen.queryByText(/Anula dados/)).not.toBeInTheDocument();
});
