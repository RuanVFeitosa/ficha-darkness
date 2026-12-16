import React, { useState } from 'react';
import Icon from '@mdi/react';
import { mdiTuneVariant } from '@mdi/js';
import { ATTRIBUTES, GRADES, RESOURCES, integrityMax } from '../../data/espiral';
import { EspiralDie } from '../espiral/EspiralDice';
import { espiralDie } from '../../utils/espiralDice';
import { isProtocolSheet } from '../../data/protocoloDarkness';
import { DOMAINS, SKILLS, domainUseCost, skillState } from '../../utils/oppositionSkills';

const ranks = ['Destreinado','Iniciado','Treinado','Experiente','Especialista','Mestre'];

export function Attributes({sheet,update}) {
  return <div className="dsv-attributes">
    {Object.entries(ATTRIBUTES).map(([key,attribute])=>{
      const stage=sheet.attributes[key]-1;
      const sides=4+stage*2;
      return <div key={key}>
        {attribute.name}
        <b aria-label={'Dado de '+sides+' faces'}>{espiralDie(sides)}</b>
        <span>{attribute.stages[stage]}</span>
        {update && <select aria-label={attribute.name} value={stage+1} onChange={e=>{
          const attributes={...sheet.attributes,[key]:Number(e.target.value)};
          update({attributes,...(key==='pulso'?{integrity:Math.min(sheet.integrity,integrityMax(attributes.pulso))}:{})});
        }}>
          {attribute.stages.map((label,i)=><option key={label} value={i+1}>{espiralDie(4+2*i)} · {label}</option>)}
        </select>}
      </div>;
    })}
  </div>;
}

function Reserve({name,kind,skill,change}) {
  const domain=kind==='domain';
  const title=domain?'Domínio':'Impulso';
  const max=skill[kind+'Max'];
  const current=skill[kind+'Remaining'];
  return <div className={'dse-marks '+kind} role="group" aria-label={title+' de '+name+': '+current+'/'+max}>
    <span>{title}</span>
    {Array.from({length:5},(_,i)=><button type="button" key={i}
      aria-label={title+' de '+name+' · '+(i+1)+(i?' pontos':' ponto')}
      aria-pressed={current>i} disabled={i>=max} onClick={()=>change({[kind+'Remaining']:current===i+1?i:i+1})}>
      {domain?<i/>:<EspiralDie sides={skill.impulseSides}/>}
    </button>)}
    {max>5 && <small>{current}/{max}</small>}
  </div>;
}

export function SkillGrid({sheet,names=SKILLS,update,configure,expanded}) {
  return <div className="dse-skills">
    {names.map(name=>{
      const skill=skillState(sheet,name);
      const rank=skill.domainMax===skill.impulseMax && skill.domainMax<=5?ranks[skill.domainMax]:'Personalizada';
      return <section key={name} className={'dse-entry'+(expanded===name?' is-open':'')}>
        <div className="dse-line">
          <button className="dse-name" type="button" onClick={()=>configure(name)} aria-label={'Editar '+name}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
              <path d="M10 1 19 10 10 19 1 10Z" fill="none" stroke="currentColor"/>
              {[ [10,6],[6,10],[14,10],[10,14] ].map(([cx,cy])=><circle key={cx+'-'+cy} cx={cx} cy={cy} r="1" fill="currentColor"/>)}
            </svg>
            <span><strong>{name}</strong><small>{SKILLS.indexOf(name)>=10?'Resistência · ':''}{rank} <em>· {skill.domain}</em></small></span>
          </button>
          <div>{['domain','impulse'].map(kind=><Reserve key={kind} name={name} kind={kind} skill={skill}
            change={patch=>update({oppositionSkills:{...sheet.oppositionSkills,[name]:{...sheet.oppositionSkills?.[name],...skill,...patch}}},name)}/>)}</div>
          <button className="dse-tune" type="button" aria-label={'Configurar '+name} aria-expanded={expanded===name} onClick={()=>configure(name)}>
            <Icon path={mdiTuneVariant} size={.73}/>
          </button>
        </div>
        {expanded===name && <ProtocolSkill name={name} sheet={sheet} update={update}/>}
      </section>;
    })}
  </div>;
}

export function Counter({ label, value, onChange, min=0, max=Number.MAX_SAFE_INTEGER, title=label }) {
  const n = Number(value) || 0;
  return <div className="dse-counter">
    <span>{title}</span>
    <div className="dsv-stepper">
      <button type="button" aria-label={'Diminuir ' + label} disabled={n<=min} onClick={() => onChange(n-1)}>−</button>
      <input aria-label={label} type="number" min={min} max={max} value={n}
        onFocus={e=>e.target.select()} onChange={e=>onChange(Math.min(max,Math.max(min,Math.floor(Number(e.target.value)||0))))}/>
      <button type="button" aria-label={'Aumentar ' + label} disabled={n>=max} onClick={() => onChange(n+1)}>+</button>
    </div>
  </div>;
}

function ProtocolSkill({ name, sheet, update }) {
  const skill = skillState(sheet,name);
  const shared = skill.domainMax === skill.impulseMax && skill.domainMax <= 5;
  function patch(changes) {
    update({oppositionSkills:{...sheet.oppositionSkills,[name]:{
      ...sheet.oppositionSkills?.[name],...skill,...changes,
    }}});
  }
  function resize(kind, value) {
    const spent = skill[kind+'Max'] - skill[kind+'Remaining'];
    return { [kind+'Max']:value, [kind+'Remaining']:Math.max(0,value-spent) };
  }
  return <section className="dse-skill">
    <div className="dse-row">
      <strong>{name}</strong>
      <select aria-label={'Treinamento de '+name} value={shared ? skill.domainMax : 'custom'}
        onChange={e=>patch({...resize('domain',Number(e.target.value)),...resize('impulse',Number(e.target.value))})}>
        {!shared && <option value="custom" disabled>Personalizado</option>}
        {ranks.map((rank,i)=><option key={rank} value={i}>{i} · {rank}</option>)}
      </select>
    </div>
    <div className="dse-grid">
      {['domain','impulse'].map((kind,i)=>{
        const label = i ? 'Impulso' : 'Domínio';
        const max = skill[kind+'Max'];
        return <div className="dse-reserve" key={kind}>
          <Counter label={label+' de '+name} title={label+' · '+skill[kind+'Remaining']+'/'+max}
            value={skill[kind+'Remaining']} max={max} onChange={value=>patch({[kind+'Remaining']:value})}/>
          <Counter label={'Limite de '+label+' de '+name} title="Limite" value={max} max={99}
            onChange={value=>patch(resize(kind,value))}/>
        </div>;
      })}
      <label>Modalidade de Domínio
        <select aria-label={'Modalidade de '+name} value={skill.domain} onChange={e=>patch({domain:e.target.value,domainCost:domainUseCost(e.target.value)})}>
          {DOMAINS.map(mode=><option key={mode} value={mode}>{mode} · {domainUseCost(mode)}</option>)}
        </select>
      </label>
      <label>Dado de Impulso
        <select aria-label={'Dado de Impulso de '+name} value={skill.impulseSides} onChange={e=>patch({impulseSides:Number(e.target.value)})}>
          {[4,6,8,10,12].map(n=><option key={n} value={n}>d{n}</option>)}
        </select>
      </label>
    </div>
    {!isProtocolSheet(sheet) && <Counter label={'Custo de Domínio de '+name} min={1} max={99} value={skill.domainCost} onChange={domainCost=>patch({domainCost})}/>}
  </section>;
}

export default function SheetSkills({sheet,update,initialSkill}) {
  const [expanded,setExpanded]=useState(initialSkill);
  const [filter,setFilter] = useState(initialSkill || '');
  const clean = str=>str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const names = SKILLS.filter(name=>clean(name).includes(clean(filter.trim())));
  return <>
    <input type="search" aria-label="Buscar perícia" placeholder="Buscar perícia" value={filter} onChange={e=>setFilter(e.target.value)}/>
    <p>Toque nas marcas para alterar os pontos ou no nome para ajustar o treinamento e os limites.</p>
    {!isProtocolSheet(sheet) && <p>Esta ficha usa graus de treinamento. As reservas de Domínio e Impulso só entram em jogo no Protocolo Darkness.</p>}
    <SkillGrid names={names} sheet={sheet} update={update} expanded={expanded} configure={name=>setExpanded(expanded===name?null:name)}/>
    {!names.length && <p>Nenhuma perícia encontrada.</p>}
  </>;
}

export function ResourceEditor({sheet,update}) {
  const [resource,setResource]=useState(RESOURCES[0]);
  const bonuses=sheet.temporaryResources?.[resource] || [];
  const replace=values=>update({temporaryResources:{...sheet.temporaryResources,[resource]:values}});
  return <><div className="dse-grid">
    {RESOURCES.map(name=><label key={name}>{name}
      <select value={sheet.resources[name]} onChange={e=>update({resources:{...sheet.resources,[name]:Number(e.target.value)}})}>
        {GRADES.map((grade,i)=><option key={grade} disabled={i===0 && ['Controle Mental','Propósito'].includes(name)} value={i}>{i+1} · {grade}</option>)}
      </select>
    </label>)}
  </div>
    <h3>Graus temporários</h3>
    <label>Perícia<select value={resource} onChange={e=>setResource(e.target.value)}>
      {RESOURCES.map(name=><option key={name} value={name}>{name} ({sheet.temporaryResources?.[name]?.length || 0})</option>)}
    </select></label>
    {bonuses.map((bonus,i)=><div key={bonus.id || i} className="dse-row">
      <Counter label={'Rolagens restantes · '+(i+1)} min={1} max={99} value={bonus.rollsRemaining}
        onChange={rollsRemaining=>replace(bonuses.map((b,j)=>j===i?{...b,rollsRemaining}:b))}/>
      <button onClick={()=>replace(bonuses.filter((_,j)=>j!==i))}>Remover</button>
    </div>)}
    <button onClick={()=>replace([...bonuses,{id:window.crypto?.randomUUID?.() || String(Date.now()),rollsRemaining:1}])}>+ Grau temporário</button>
  </>;
}

