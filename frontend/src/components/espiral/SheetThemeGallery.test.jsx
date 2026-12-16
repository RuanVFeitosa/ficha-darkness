import React,{useState} from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import SheetThemeGallery,{PortraitThemeBackdrop} from './SheetThemeGallery';
import {sheetTheme,portraitPlacementStyle} from '../../data/sheetThemes';
import {freshProtocolSheet} from '../../data/protocoloDarkness';
import {normalizarFichaEspiral} from '../../data/espiral';

test('guarda posição e tamanho por tema e restaura cada camada separadamente',()=>{
 function Sheet(){
   const [sheet,setSheet]=useState({...freshProtocolSheet(),themePreset:'pride-trans'});
   return <><SheetThemeGallery sheet={sheet} setSheet={setSheet}/><div data-testid="saved">{JSON.stringify(sheet)}</div></>;
 }
 render(<Sheet/>);
 const slider=name=>screen.getByRole('slider',{name});
 fireEvent.change(slider('Tamanho · Símbolo'),{target:{value:'155'}});
 fireEvent.change(slider('Horizontal · Bandeira'),{target:{value:'-20'}});
 fireEvent.change(slider('Vertical · Símbolo'),{target:{value:'15'}});
 const loaded=normalizarFichaEspiral(JSON.parse(screen.getByTestId('saved').textContent));
 expect(portraitPlacementStyle(loaded,sheetTheme(loaded.themePreset))).toMatchObject({
   '--pd-symbol-scale':1.55,'--pd-backdrop-x':'-20%','--pd-symbol-top':'65%'
 });
 fireEvent.click(screen.getByRole('button',{name:'Universo Darkness'}));
 fireEvent.click(screen.getByRole('button',{name:'Aplicar tema Espiral'}));
 expect(slider('Tamanho · Símbolo')).toHaveValue('199');
 fireEvent.change(slider('Horizontal · Símbolo'),{target:{value:'0'}});
 expect(slider('Horizontal · Símbolo')).toHaveValue('0');
 fireEvent.click(screen.getByRole('button',{name:'Restaurar padrão · Símbolo'}));
 expect(slider('Horizontal · Símbolo')).toHaveValue('32');
 expect(slider('Vertical · Símbolo')).toHaveValue('-7');
 fireEvent.click(screen.getByRole('button',{name:'Orgulho LGBTQI+'}));
 fireEvent.click(screen.getByRole('button',{name:'Aplicar tema Transgênero'}));
 expect(slider('Tamanho · Símbolo')).toHaveValue('155');
 fireEvent.click(screen.getByRole('button',{name:'Restaurar padrão · Símbolo'}));
 expect(slider('Tamanho · Símbolo')).toHaveValue('100');
 expect(slider('Horizontal · Bandeira')).toHaveValue('-20');
});

test('aplica temas e permite escolher bandeira e personalizar faixas',()=>{
 function Sheet(){const [sheet,setSheet]=useState({name:'Ana'});return <><SheetThemeGallery sheet={sheet} setSheet={setSheet}/><div data-testid="sheet">{JSON.stringify(sheet)}</div></>;}
 render(<Sheet/>);
 fireEvent.click(screen.getByRole('button',{name:'Aplicar tema Espiral'}));
 expect(JSON.parse(screen.getByTestId('sheet').textContent).themePreset).toBe('espiral');
 fireEvent.click(screen.getByRole('button',{name:'Orgulho LGBTQI+'}));
 fireEvent.click(screen.getByRole('button',{name:'Aplicar tema Transgênero'}));
 expect(JSON.parse(screen.getByTestId('sheet').textContent).themePreset).toBe('pride-trans');
 fireEvent.click(screen.getByRole('button',{name:'Aplicar tema Minha bandeira'}));
 fireEvent.change(screen.getByLabelText('Cor da faixa 1'),{target:{value:'#aa2255'}});
 expect(JSON.parse(screen.getByTestId('sheet').textContent).customPrideFlag[0]).toBe('#aa2255');
});
test('usa a imagem do Julgamento e a bandeira escolhida no fundo do retrato',()=>{
 const {container,rerender}=render(<PortraitThemeBackdrop theme={sheetTheme('ato-iii')}/>);
 expect(container.querySelector('img')).toHaveAttribute('src','/tema-ato-iii-julgamento.png');
 rerender(<PortraitThemeBackdrop theme={sheetTheme('pride-trans')}/>);
 expect(container.querySelector('svg')).toHaveAttribute('aria-label','Bandeira Transgênero');
});
