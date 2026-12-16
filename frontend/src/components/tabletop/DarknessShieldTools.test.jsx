import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import DarknessShieldTools from './DarknessShieldTools';
test('Mestre rola seu lado sem rolar pelo personagem',()=>{jest.spyOn(Math,'random').mockReturnValue(0);render(<DarknessShieldTools/>);fireEvent.click(screen.getByText('Preparar oposição'));fireEvent.click(screen.getByText('Rolar Oposição'));expect(screen.getByRole('status')).toHaveTextContent('Soma da Oposição');expect(screen.queryByText(/êxito/i)).not.toBeInTheDocument();Math.random.mockRestore();});
