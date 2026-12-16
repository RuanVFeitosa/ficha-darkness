import {oppositionSummary} from '../../utils/opposition';
import {OppositionResult} from '../espiral/OppositionRoll';
import RollingDie from '../espiral/RollingDie';
import { espiralDiceText } from '../../utils/espiralDice';
import React,{useEffect,useRef,useState} from 'react';
import { injurySeverity } from '../../utils/espiralInjuries';
import '../../styles/RollNotifications.css';

export function mechanicRolls(mechanics) {
 const rolls=[];
 for(const event of mechanics?.events || []) {
  const revolt=event.revolt;
  if(!revolt) continue;
  for(const [front,plan] of Object.entries(revolt.plans || {})) {
   const test=plan.groupTest || revolt.results?.[front]?.test;
   if(test) rolls.push({id:`mechanic:${event.id}:${revolt.round}:${front}`,autor_nome:test.autor || event.nome || 'Revolta',expressao:test.titulo,resultado:test.exitos,detalhes:{...test,faces:6,versaoRegras:'1.0'}});
  }
  for(const [front,state] of Object.entries(revolt.fronts || {})) {
   const result=state.finalTest, test=result?.test;
   if(test) rolls.push({id:`mechanic:${event.id}:final:${front}:${JSON.stringify(test.dados)}`,autor_nome:result.author || 'Revolta',expressao:test.titulo,resultado:test.exitos,detalhes:{...test,faces:6,versaoRegras:'1.0'}});
  }
 }
 return rolls;
}
export function notificationTitle(roll){
 const detail=roll.detalhes || {};
 if(detail.tipo==='dano') {
  if(detail.sistema!=='espiral') return 'Dano';
  const damage=Number(detail.total ?? roll.resultado);
  if(!Number.isFinite(damage)) return 'Dano';
  const severity=damage>=13 ? 'Catastrófica / Fatal' : injurySeverity(damage);
  return severity ? `Lesão ${severity}` : 'Sem lesão';
 }
 return detail.outcome || (detail.versaoRegras==='1.0' ? detail.critico ? 'Crítico' : detail.sucesso ? 'Sucesso' : 'Falha' : 'Resultado');
}
export function RollHistory({rolls=[]}) {
 return <div className="tt3-shared-roll-history">{rolls.length ? rolls.map(roll=><article key={roll.id}><div><strong>{roll.autor_nome || 'Jogador'}</strong><small>{roll.detalhes?.sistema === 'espiral' ? espiralDiceText(roll.expressao || 'Teste') : roll.expressao || 'Teste'}</small>{roll.detalhes?.difficulty !== undefined && <small>{roll.detalhes.context || 'Dificuldade'} · {roll.detalhes.difficulty} · {roll.detalhes.outcome}</small>}{roll.criado_em && <time>{new Date(roll.criado_em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</time>}</div><b>{roll.detalhes?.resolution==='opposition'?oppositionSummary(roll.detalhes):roll.resultado}</b></article>) : <p>Nenhuma rolagem nesta campanha.</p>}</div>;
}
export function notificationDice(roll) {
 const detail=roll.detalhes || {};
 const sides=Number(detail.faces || detail.sides || String(roll.expressao || '').match(/d(\d+)/i)?.[1]) || 20;
 const source=detail.dadosDetalhados?.length ? detail.dadosDetalhados : detail.dados?.length ? detail.dados : detail.dice?.length ? detail.dice : detail.rolagens?.length ? detail.rolagens : [roll.resultado];
 const dice=source.map(die => ({value:Number(typeof die==='object' ? die.valor ?? die.value : die),sides:Number(die?.faces || die?.sides) || sides})).filter(die => Number.isFinite(die.value));
 const pool=[...dice.map((die,index)=>detail.bonusDice>0 && index>=dice.length-detail.bonusDice ? {...die,bonus:true}:die),...(Array.isArray(detail.pressure) ? detail.pressure.map(value=>({value,sides:6,pressure:true})):[]),...(Array.isArray(detail.extra)?detail.extra.map((value,index)=>({value,sides:Number(detail.extraDieSides?.[index] ?? detail.extraSides)||6,...(index===detail.relationshipExtraIndex?{relationship:true}:{})})):[])];
 return [...pool.map((die,index)=>detail.pavor?.cancelled?.[index]?{...die,cancelled:true}:die),...(detail.pavor && Number.isFinite(Number(detail.pavor.value))?[{value:Number(detail.pavor.value),sides:Number(detail.pavor.sides)||6,dread:true}]:[])];
}
function FloatingRoll({roll}) {
 const [rolling,setRolling]=useState(true);
 useEffect(() => {const timer=setTimeout(() => setRolling(false),1200);return () => clearTimeout(timer);},[]);
 const title=notificationTitle(roll);
 return <article className={`tt3-floating-roll ${rolling ? 'is-rolling' : 'is-revealed'}`} style={{'--pavor-primary':roll.detalhes?.pavor?.colors?.primary || '#db5b52','--pavor-glow':roll.detalhes?.pavor?.colors?.glow || '#e14d43'}} aria-label={`Rolagem de ${roll.autor_nome || 'Jogador'}`}>
  <div className="tt3-roll-author">{roll.autor_nome || 'Jogador'}</div>
  {<div className="tt3-roll-test">{roll.detalhes?.sistema==='espiral' ? espiralDiceText(roll.expressao || 'Teste') : roll.expressao || 'Teste'}</div>}
  {roll.detalhes?.resolution==='opposition'?<OppositionResult result={roll.detalhes} rolling={rolling}/>:<div className="tt3-physical-dice" aria-label="Dados rolados" aria-busy={rolling}>{notificationDice(roll).map((die,index)=><div key={index} className={'pd-roll-die '+(die.pressure?'pressure':die.dread?'dread':die.bonus?'bonus':die.relationship?'relationship':'')+(die.cancelled && !rolling?' cancelled':!rolling && roll.detalhes?.type!=='formula' && roll.detalhes?.sistema==='espiral' && die.value>=4 && !die.dread?' hit':'')} aria-label={rolling?'Dado rolando':undefined}><RollingDie sides={die.sides} value={die.value} rolling={rolling} index={index}/><small>{die.dread?'Pavor':die.pressure?'Pressão':die.relationship?'Relação':die.bonus?'Bônus':''}{!rolling && die.cancelled?' · Anulado':''}</small></div>)}</div>}
  {!rolling && roll.detalhes?.resolution!=='opposition' && <h2 className={/falha|fracasso/i.test(title) ? 'is-failure' : /sucesso|crítico/i.test(title) ? 'is-success' : ''}>{title}</h2>}
 </article>;
}
export default function RollNotifications({rolls=[],mechanics,sheetRollSource=null}) {
 const known=useRef(null),timers=useRef([]);
 const [recent,setRecent]=useState([]);
 useEffect(()=>{
  const visible=[...rolls,...mechanicRolls(mechanics)];
  if(!known.current){known.current=new Set(visible.map(roll=>roll.id));return;}
  const fresh=visible.filter(roll=>!known.current.has(roll.id));
  if(!fresh.length)return;
  fresh.forEach(roll=>known.current.add(roll.id));
  const notify=fresh.filter(roll=>!sheetRollSource || roll.detalhes?.sourceSheetId!==sheetRollSource);
  setRecent(previous=>[...notify,...previous].slice(0,3));
  timers.current.push(setTimeout(()=>setRecent(previous=>previous.filter(roll=>!fresh.some(item=>item.id===roll.id))),7000));
 },[rolls,mechanics,sheetRollSource]);
 useEffect(()=>()=>timers.current.forEach(clearTimeout),[]);
 const displayed=recent.filter(roll=>!sheetRollSource || roll.detalhes?.sourceSheetId!==sheetRollSource);
 if(!displayed.length)return null;
 return <aside className={`tt3-roll-popups tt3-transparent-rolls tt3-sheet-style-rolls`} aria-label="Rolagens recentes" aria-live="polite">{displayed.map(roll=><FloatingRoll key={roll.id} roll={roll}/>)}</aside>;
}
