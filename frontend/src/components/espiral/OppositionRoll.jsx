import React, {useState} from 'react';
import RollingDie from './RollingDie';
import EspiralDice, {EspiralDie} from './EspiralDice';
import {OPPOSITION_SIDES,rollOppositionSide} from '../../utils/opposition';
import {skillState,DIFFICULTY_NAMES,DOMAIN_HELP} from '../../utils/oppositionSkills';
import '../../styles/OppositionRoll.css';
const names={capacity:'Capacidade',impulse:'Impulso',opposition:'Oposição',tension:'Tensão'};
const attributeNames={pulso:'Pulso',razao:'Razão',sentido:'Sentido',voz:'Voz'};
const attributeDie = stage => Math.max(4, Math.min(12, (Number(stage) || 2) * 2 + 2));

function AttributeChoices({attributes, selected, locked, onChange}) {
 return <fieldset className="pd-roll-attributes" disabled={locked}>
  <legend>Atributo da rolagem</legend>
  {locked && <p>Esta abordagem usa Sentido.</p>}
  <div className="pd-roll-attribute-options">
   {Object.entries(attributeNames).filter(([key]) => key in attributes).map(([key, name]) => {
    const sides = attributeDie(attributes[key]);
    return <label key={key} className={selected === key ? 'is-selected' : undefined}>
     <input type="radio" name="roll-attribute" value={key} checked={selected === key}
      aria-label={name + ' · d' + sides} onChange={() => onChange(key)}/>
     <span aria-hidden="true"><EspiralDie sides={sides}/></span>
     <strong>{name}</strong>
    </label>;
   })}
  </div>
 </fieldset>;
}
export function OppositionResult({result,rolling,portrait=false}){
 const single=Boolean(result.side);
 const groups=single?[[result.side==='opposition'?'Oposição':'Personagem',result.side==='opposition'?['opposition','tension']:['capacity','impulse'],result.total]]:[['Personagem',['capacity','impulse'],result.playerTotal],['Oposição',['opposition','tension'],result.oppositionTotal]];
 return <div className={'pd-opposition-result '+(single?'pd-single-result':'')}><div className="pd-opposition-sides">{groups.map(([title,keys,total])=><section key={title}><span className="es-eyebrow">{title}</span><div className="pd-opposition-dice">{result.oppositionDice.filter(d=>keys.includes(d.key)).map((d,i)=><div className={'pd-opposition-slot '+d.key} key={d.key} style={d.key==='impulse'&&result.impulseSource==='pressure'?{'--die-light':result.pressureColors?.primary,'--die-dark':result.pressureColors?.glow}:undefined}><RollingDie sides={d.sides} value={d.value} rolling={rolling} index={i}/><small>{names[d.key]}{d.key==='impulse'&&result.impulseSource==='pressure'?' · Pressão':''}</small></div>)}</div>{!portrait && <strong>{rolling?'…':total}</strong>}</section>)}</div><p role="status">{rolling?'Dados rolando':result.pendingOpposition && portrait ? <>
 <strong className="pd-sum-label">Sua soma</strong>
 <span className="pd-sum-value">{result.total}</span>
 </> : result.pendingOpposition?<><strong>{result.side==='opposition'?'Soma da Oposição':'Sua soma'}</strong><span>{result.total} · {result.side==='opposition'?'Compare com o resultado do personagem.':'Aguardando o resultado do outro lado.'}</span></>:<><strong>{result.outcome}</strong><span>{result.playerTotal} × {result.oppositionTotal}</span></>}</p>{!rolling&&result.pressureConflict&&<p className="pd-pressure-conflict"><strong>Conflito de Pressão</strong><small>Pressão {result.oppositionDice.find(d=>d.key==='impulse')?.value} &gt; Capacidade natural {result.originalCapacity}. Resolva a consequência com o Mestre.</small></p>}{result.domainApplied&&<p><small>Domínio · {result.domainApplied}</small></p>}{result.oppositionAdjustment&&<p><small>Compreensão: o Mestre reduz a Oposição em uma categoria, até <EspiralDie sides={4}/>.</small></p>}{result.pavorTension>0&&<p><small>Pavor: informe ao outro lado a Tensão <EspiralDie sides={result.pavorTension}/>.</small></p>}</div>;
}
export default function OppositionRoll({attributes,initialAttribute='pulso',label,onCancel,onResolve,settings={},onSettings,sheet,skillName,initialImpulse=false,side='player',inline=false,renderAttributes}){
 const master=side==='opposition';
 const [attribute,setAttribute]=useState(initialAttribute);
 const rollLabel = inline && label === attributeNames[initialAttribute] ? attributeNames[attribute] : label;
 const [defense,setDefense]=useState('none');
 const [source,setSource]=useState(() => {
  if(initialImpulse)return 'circumstance';
  return skillName && sheet?.oppositionPressure?.intensity && !skillState(sheet,skillName).impulseRemaining
   ? 'pressure' : 'none';
 });
 const [impulse,setImpulse]=useState(settings.impulse||(initialImpulse?4:0));
 const [pressure,setPressure]=useState(sheet?.oppositionPressure?.intensity||0);
 const [opposition,setOpposition]=useState(settings.opposition||6);
 const [tension,setTension]=useState(settings.tension||0);
 const [beforeDomain,setBeforeDomain]=useState(false);
 const [environment,setEnvironment]=useState(true);
 const [error,setError]=useState('');
 const skill=skillState(sheet,skillName),pre=['Compreensão','Superação'].includes(skill.domain);
 const base=attributeDie(attributes?.[attribute]);
 const capacity=beforeDomain&&skill.domain==='Superação'?Math.min(12,base+2):base;
 const impulseSides=defense==='dodge'?base:source==='skill'?skill.impulseSides:source==='pressure'?pressure:source==='circumstance'?impulse:0;
 function submit(e){e.preventDefault();try{
  if(!master&&source==='skill'&&defense!=='dodge'&&skill.impulseRemaining<1)throw new Error('Impulso da perícia esgotado.');
  if(beforeDomain&&(skill.domainRemaining<skill.domainCost||(skill.domain==='Superação'&&base===12)||(skill.domain==='Compreensão'&&!environment)))throw new Error('Domínio indisponível para este teste.');
  const result=rollOppositionSide(master?{opposition:{sides:opposition},tension:{sides:tension||null}}:{capacity:{sides:capacity},impulse:{sides:impulseSides||null}},side);
  const natural=result.oppositionDice.find(d=>d.key==='capacity')?.value,boost=result.oppositionDice.find(d=>d.key==='impulse')?.value;
  const config=master?{...settings,opposition,tension}:{...settings,impulse};
  onResolve({...result,label:rollLabel,attribute,skillName:master?undefined:skillName||undefined,domainMode:skill.domain,domainCost:skill.domainCost,defense,impulseSource:source,pressureIntensity:pressure,originalCapacity:natural,pressureConflict:!master&&defense!=='dodge'&&source==='pressure'&&boost>natural,spendImpulse:!master&&defense!=='dodge'&&source==='skill',spendDomain:!master&&beforeDomain,...(beforeDomain?{domainApplied:skill.domain,oppositionAdjustment:skill.domain==='Compreensão'?-1:undefined}:{}),oppositionSettings:config,pressureColors:sheet?.oppositionPressure?.colors});
  onSettings?.(config);
 }catch(cause){setError(cause.message);}}
 const choices = {selected:attribute, locked:defense !== 'none', onChange:key=>{setAttribute(key);setBeforeDomain(false);}};
 const approach = !master&&sheet&&<div className="pd-player-context"><label>Abordagem<select value={defense} onChange={e=>{setDefense(e.target.value);setBeforeDomain(false);setSource('none');if(e.target.value!=='none')setAttribute('sentido');}}><option value="none">Teste convencional</option><option value="natural">Defesa Natural</option><option value="dodge">Esquiva</option></select></label></div>;
 const dice=master?[['opposition',opposition],['tension',tension]]:[['capacity',capacity],['impulse',impulseSides]];
 return <div className={inline ? "pd-portrait-prepare" : "es-roll-modal-backdrop"} onMouseDown={e=>{if(!inline && e.target===e.currentTarget)onCancel();}}><form className={'pd-opposition-preparer pd-player-preparer'+(master?'':' pd-action-studio')} role={inline ? "region" : "dialog"} aria-modal={inline ? undefined : true} data-roll-panel={inline ? "" : undefined} tabIndex={inline ? -1 : undefined} aria-labelledby="opposition-title" onKeyDown={event=>{if(inline && event.key==='Escape')onCancel();}} onSubmit={submit}><header><div><span className="es-eyebrow">{master?'O OUTRO LADO':'PREPARAR ROLAGEM'}</span><h2 id="opposition-title">{rollLabel}</h2></div><button type="button" aria-label="Fechar preparação" onClick={onCancel}>×</button>{master&&<p>Role a Oposição e, quando houver, a Tensão.</p>}</header>
 <div className="pd-action-body">
 <div className="pd-action-main">
 {!master && (renderAttributes ? renderAttributes(choices) : <AttributeChoices attributes={attributes || {}} {...choices}/>)}
 {!master&&<h3 className="pd-action-tray-title">Seus dados</h3>}
 <div className="pd-player-dice">{dice.map(([key,sides])=><section className={key} key={key} style={key==='impulse'&&source==='pressure'&&defense!=='dodge'?{'--die-light':sheet?.oppositionPressure?.colors?.primary,'--die-dark':sheet?.oppositionPressure?.colors?.glow}:undefined}><div className="pd-player-die-heading"><span>{names[key]}</span>{!sides&&<small>Opcional</small>}</div><div className="pd-player-die-art">{sides?<RollingDie sides={sides} value={sides} rolling={false}/>:<span className="pd-no-impulse">+</span>}</div>
 {key==='capacity'?(inline ? approach : <p className="pd-player-die-note">{attributeNames[attribute]}{capacity !== base ? ' · Superação' : ''}</p>):key==='impulse'?<>{defense==='dodge'?<p className="pd-player-die-note">Sentido · Reação de Esquiva</p>:<label><span>Fonte do Impulso</span><select aria-label="Fonte do Impulso" value={source} onChange={e=>setSource(e.target.value)}><option value="none">Sem Impulso</option><option value="circumstance">Circunstância</option>{sheet&&<option value="pressure">Pressão voluntária</option>}{skillName&&<option value="skill">Perícia · {skill.impulseRemaining}/{skill.impulseMax}</option>}</select></label>}{defense!=='dodge'&&['circumstance','pressure'].includes(source)&&<label><span>Categoria</span><select aria-label="Dado de Impulso" value={source==='pressure'?pressure:impulse} onChange={e=>source==='pressure'?setPressure(Number(e.target.value)):setImpulse(Number(e.target.value))}><option value={0}>Sem dado</option>{OPPOSITION_SIDES.map(n=><option key={n} value={n}>{n} faces</option>)}</select></label>}</>:<label><span>{key==='opposition'?'Dificuldade ou dado adversário':'Categoria'}</span><select aria-label={'Dado de '+names[key]} value={sides} onChange={e=>key==='opposition'?setOpposition(Number(e.target.value)):setTension(Number(e.target.value))}>{key==='tension'&&<option value={0}>Sem Tensão</option>}{OPPOSITION_SIDES.map(n=><option key={n} value={n}>{n} faces{key==='opposition'?' · '+DIFFICULTY_NAMES[n]:''}</option>)}</select></label>}</section>)}</div>
 </div>
 {!master&&sheet&&<aside className="pd-action-options">
 {!inline && approach}
 {skillName&&<div className="pd-player-domain">{inline ?
 <details className="pd-domain-info">
   <summary><span>Domínio</span><strong>{skill.domain}</strong><small>{skill.domainRemaining < skill.domainCost ? 'Sem reserva' : skill.domainRemaining+'/'+skill.domainMax}</small></summary>
   <p><EspiralDice value={DOMAIN_HELP[skill.domain]}/> · Custo {skill.domainCost}</p>
 </details> :
 <><div><span>DOMÍNIO</span><strong>{skill.domain}</strong><small>{skill.domainRemaining}/{skill.domainMax} · custo {skill.domainCost}</small></div><p><EspiralDice value={DOMAIN_HELP[skill.domain]}/></p></>}{pre?<>{skill.domain==='Compreensão'&&sheet.ruleset!=='protocolo-darkness-v1'&&<label className="pd-player-check"><input type="checkbox" checked={environment} onChange={e=>{setEnvironment(e.target.checked);setBeforeDomain(false);}}/>É uma tarefa ambiental</label>}<label className="pd-player-check"><input type="checkbox" checked={beforeDomain} disabled={skill.domainRemaining<skill.domainCost||(skill.domain==='Superação'&&base===12)||(skill.domain==='Compreensão'&&!environment)} onChange={e=>setBeforeDomain(e.target.checked)}/>{skill.domain==='Compreensão'?'Compreensão confirmada pelo Mestre':'Usar Domínio antes da rolagem'}</label></>:!inline&&<small>{skill.domainRemaining>=skill.domainCost?'Disponível após rolar.':'Reserva insuficiente.'}</small>}</div>}
 {!master&&source==='pressure'&&defense!=='dodge'&&<p className="pd-player-notice">Pressão maior que a Capacidade natural causa Conflito, mesmo após usar Domínio.</p>}
 </aside>}
 </div>
 {error&&<p role="alert">{error}</p>}<footer>{inline ? <span className="pd-roll-formula">{attributeNames[attribute]} · d{capacity}{impulseSides ? " + d"+impulseSides : ""}</span> : <span>{!master && attributeNames[attribute]+" · "}<EspiralDie sides={master ? opposition : capacity}/>{Boolean(master ? tension : impulseSides) && <> + <EspiralDie sides={master ? tension : impulseSides}/></>}</span>}<button type="submit">{master?'Rolar Oposição':'Rolar meus dados'}</button></footer></form></div>;
}
