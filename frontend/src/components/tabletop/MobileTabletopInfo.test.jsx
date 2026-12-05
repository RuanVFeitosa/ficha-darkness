import React from 'react';
import {render,screen,fireEvent,act} from '@testing-library/react';
import MobileTabletopInfo from './MobileTabletopInfo';

test('mostra cena, personagem e ajuda de toque correspondente ao modo',()=>{
 const {rerender}=render(<MobileTabletopInfo scene="Loja" character="Alessandra" movementMode="click" speed="2"/>);
 expect(screen.getByText('Loja')).toBeInTheDocument();
 expect(screen.getByText(/Alessandra · Cena 3D · 2×/)).toBeInTheDocument();
 expect(screen.queryByRole('heading',{name:'Controles de toque'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Ajuda de toque'}));
 expect(screen.getByText('Toque no chão para caminhar até o destino.')).toBeInTheDocument();
 rerender(<MobileTabletopInfo scene="Loja" character="Alessandra" tactical speed="2"/>);
 expect(screen.getByText('Arraste seu token para movê-lo no mapa.')).toBeInTheDocument();
 expect(screen.queryByText(/WASD|botão direito|Ctrl/)).toBeNull();
});

test('avisos ficam legíveis por alguns segundos e depois liberam a cena',()=>{
 jest.useFakeTimers();
 const {rerender,unmount}=render(<MobileTabletopInfo scene="Loja" notice="Token reposicionado."/>);
 expect(screen.getByRole('status')).toHaveTextContent('Token reposicionado.');
 act(()=>jest.advanceTimersByTime(5000));expect(screen.queryByRole('status')).toBeNull();
 rerender(<MobileTabletopInfo scene="Loja" notice="Não foi possível salvar."/>);
 act(()=>jest.advanceTimersByTime(5000));expect(screen.getByRole('status')).toBeInTheDocument();
 act(()=>jest.advanceTimersByTime(4000));expect(screen.queryByRole('status')).toBeNull();
 unmount();jest.useRealTimers();
});
