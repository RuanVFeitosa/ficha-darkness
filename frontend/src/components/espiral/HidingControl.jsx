import { EspiralDie } from './EspiralDice';
import React,{useState} from 'react';
import Icon from '@mdi/react';
import {mdiEyeOffOutline} from '@mdi/js';
import RollingDie from './RollingDie';
import '../../styles/HidingControl.css';

export function SavedHidingDice({sheet,onClear,onToggleDie,disabled,rolling}) {
 const saved=sheet.hidingRoll;
 const dice=saved?[...saved.dice.map(value=>({value,sides:saved.sides})),...(saved.pressure||[]).map(value=>({value,sides:6,pressure:true}))]:[];
 return saved?<div className="pd-hiding-saved" role="group" aria-label="Ocultação salva"><Icon path={mdiEyeOffOutline} size={.8} aria-hidden="true"/>{rolling?<span role="status">Rolando…</span>:<>{dice.map((die,index)=><button type="button" className={'pd-hiding-saved-die'+(die.pressure?' is-pressure':'')+(saved.pavor?.cancelled[index]?' is-cancelled':'')+(saved.usedDice?.[index]?' is-used':'')} key={index} aria-label={'Dado de ocultação '+(index+1)+': d'+die.sides+' resultado '+die.value} aria-pressed={Boolean(saved.usedDice?.[index])} disabled={disabled||Boolean(saved.pavor?.cancelled[index])} onClick={()=>onToggleDie?.(index)} title={saved.pavor?.cancelled[index]?'Anulado pelo Pavor':saved.usedDice?.[index]?'Restaurar dado':'Marcar dado como usado'}><RollingDie sides={die.sides} value={die.value} rolling={false}/></button>)}{saved.pavor&&<span className="pd-hiding-saved-die is-pavor" title="Pavor"><RollingDie sides={saved.pavor.sides} value={saved.pavor.value} rolling={false}/></span>}<button type="button" aria-label="Limpar ocultação salva" disabled={disabled} onClick={onClear}>×</button></>}</div> : null;
}

export default function HidingControl({sheet,onRoll,onClear,onToggleDie,disabled,rolling,showSaved=true}) {
 const [count,setCount]=useState(2);
 const stage=Math.max(1,Math.min(5,Number(sheet.attributes?.pulso)||2));
 const sides=stage*2+2;
 return <section className="pd-hiding-control" aria-label="Se esconder">
 <div className="pd-hiding-actions"><Icon path={mdiEyeOffOutline} size={.8} aria-hidden="true"/><div className="pd-hiding-count"><button type="button" aria-label="Retirar dado de circunstância de ocultação" disabled={disabled||count<=2} onClick={()=>setCount(value=>value-1)}>−</button><span aria-live="polite">{count} × <EspiralDie sides={sides}/></span><button type="button" aria-label="Adicionar dado de circunstância de ocultação" disabled={disabled||count>=6} onClick={()=>setCount(value=>value+1)}>+</button></div><button type="button" className="pd-hiding-roll" title="Pulso · 2 dados por padrão + circunstâncias · até 6" disabled={disabled} onClick={()=>onRoll(count)}>Se esconder</button></div>
 <div className="pd-hiding-tray">{showSaved&&<SavedHidingDice sheet={sheet} onToggleDie={onToggleDie} onClear={onClear} disabled={disabled} rolling={rolling}/>}</div>
 </section>;
}
