import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '@mdi/react';
import { mdiArrowTopRight, mdiClose, mdiMinus, mdiPlus, mdiStarFourPointsOutline, mdiTrashCanOutline } from '@mdi/js';
import { integrityMax, normalizarFichaEspiral } from '../../data/espiral';
import { isProtocolSheet } from '../../data/protocoloDarkness';
import { Attributes, SkillGrid } from './SheetSkills';
import SheetEditor from './SheetEditor';

import '../../styles/DarknessSheetViewer.css';

function Profile({ sheet, id, edit, pending }) {
  const [failed, setFailed] = useState(null);
  const name = sheet.name || 'Sem nome';
  const stats = [
    ['Integridade', sheet.integrity, integrityMax(sheet.attributes?.pulso, sheet.integrityTable), '#da8d80'],
    ['Sanidade', sheet.sanity, sheet.sanityMax ?? 10, '#91b9db'],
    ['Esperança', sheet.hope, 10, '#e1be7d'],
  ];
  return <aside className="dsv-profile">
    <div className="dsv-portrait">
      {sheet.profileImage && failed !== sheet.profileImage
        ? <img src={sheet.profileImage} alt="" onError={() => setFailed(sheet.profileImage)}/>
        : <img className="dsv-symbol" src="/simbolo-darkness.png" alt=""/>}
      <div>
        {sheet.vertente && <small>{sheet.vertente}</small>}
        <h2 id="dsv-name">{name}</h2>
        <p>{[sheet.pronoun, sheet.occupation].filter(Boolean).join(' · ')}</p>
        {sheet.player && <p>Jogador · {sheet.player}</p>}
      </div>
    </div>
    <div className="dsv-health">
      {stats.map(([label, value, max, color]) => <div key={label}>
        <span>{label}</span><strong>{value ?? 0} <span>/ {max}</span></strong>
        <i><i style={{background:color,width:(max > 0 ? Math.max(0,Math.min(100,(Number(value)||0)*100/max)) : 0) + '%'}}/></i>
      </div>)}
      <div>Dados de pressão<strong>{sheet.pressure || 0}</strong></div>
    </div>
    {edit && <button className="dsv-gold dsv-edit" disabled={pending} onClick={()=>edit()}>Editar ficha</button>}
    {id && <a href={'/?sistema=espiral&ficha=' + encodeURIComponent(id)} target="_blank" rel="noopener noreferrer">Abrir ficha completa <Icon path={mdiArrowTopRight} size={.73}/></a>}
  </aside>;
}

function Summary({ sheet, edit }) {
  const resources = Object.entries(sheet.resources || {}).filter(([, grade]) => Number(grade) > 0);
  return <>
    <h3>Atributos</h3>
    <Attributes sheet={sheet}/>
    {isProtocolSheet(sheet) ? <>
      <h3>Perícias</h3>
      <SkillGrid sheet={sheet} configure={name=>edit(name)} update={(patch,name)=>edit(name,patch)}/>
    </> : <>
      <h3>Recursos treinados</h3>
    {resources.length ? <dl className="dsv-skills">{resources.map(([name,grade]) =>
      <div key={name}><dt>{name}</dt><dd>Grau {Number(grade)+1}</dd></div>)}</dl> : <p>Nenhum recurso treinado.</p>}</>}
  </>;
}

function SheetList({ field, items, save, pending }) {
  const [draft,setDraft] = useState('');
  const inventory = field === 'inventory';
  const label = inventory ? 'Adicionar item' : 'Adicionar habilidade';
  const update = next => save({[field]:next.join('\n')});
  async function add(event) {
    event.preventDefault();
    if (draft.trim() && await update([...items,draft.trim()])) setDraft('');
  }
  return <>
    <form className="dsv-add" onSubmit={add}>
      <input aria-label={label} placeholder={label} value={draft} disabled={pending} onChange={e => setDraft(e.target.value)}/>
      <button className="dsv-gold" disabled={pending || !draft.trim()}>{inventory ? 'Dar item' : 'Dar habilidade'}</button>
    </form>
    {items.length ? <ul>{items.map((item,i) => <li key={i}>
      {item}<button aria-label={'Remover ' + item} disabled={pending} onClick={() => update(items.filter((_,index) => index !== i))}><Icon path={mdiTrashCanOutline} size={.8}/></button>
    </li>)}</ul> : <p>{inventory ? 'Nenhum item em texto.' : 'Nenhuma habilidade registrada.'}</p>}
  </>;
}

const splitList = value => String(value || '').split('\n').map(line => line.trim()).filter(Boolean);

export default function DarknessSheetViewer({ ficha, onClose, onSalvar }) {
  const dialog = useRef(null);
  const [active,setActive] = useState('summary');
  const [amount,setAmount] = useState(1);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState(false);
  const [changes,setChanges] = useState(null);
  const [discard,setDiscard] = useState(false);
  const original = React.useMemo(()=>normalizarFichaEspiral(ficha.personagem || ficha),[ficha]);
  const sheet = changes ? {...original,...changes} : original;
  const dirty = changes && Object.keys(changes).length > 0;
  function leave() {
    if (pending) return;
    if (dirty) { setDiscard(true); return; }
    if (changes) setChanges(null);
    else onClose();
  }
  const [initialSkill,setInitialSkill]=useState(null);
  function edit(name=null,patch={}) {
    if (pending) return;
    setInitialSkill(name);
    setError(false);
    setChanges(patch);
    dialog.current.scrollTop=0;
  }
  const id = ficha.espiralId || ficha.fichaId?.replace(/^espiral[:_]/,'') || sheet.espiralId;
  const points = Math.max(0,Number(sheet.evolution?.points)||0);
  const delta = Number(amount);
  const inventory = splitList(sheet.inventory).filter(line=>!sheet.inventoryItems?.some(item=>item.name===line));
  const abilities = splitList(sheet.abilities);
  const gear = [...(sheet.inventoryItems || []),...(sheet.weapons || []).filter(item=>item.id!=='desarmado'),...(sheet.protections || [])];
  const acquired = sheet.evolution?.abilities || [];
  const tabs = [['summary','Resumo'],['inventory','Inventário',inventory,gear],['abilities','Habilidades',abilities,acquired]];

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function save(patch) {
    if (pending) return false;
    setPending(true);
    setError(false);
    try {
      if (await onSalvar(patch)) return true;
    } catch {
      // Preserve the editor contents on a failed request.
    } finally { setPending(false); }
    setError(true);
    return false;
  }

  function grant(event) {
    event.preventDefault();
    const next = Math.max(0,points + delta);
    if (Number.isSafeInteger(next) && next !== points) save({evolution:{...sheet.evolution,points:next}});
  }

  return createPortal(<dialog ref={dialog} className={'dsv'+(changes?' dsv-editing':'')} aria-labelledby="dsv-name"
    onCancel={e => { e.preventDefault(); if (discard) setDiscard(false); else leave(); }}
    onClick={e => { if (e.target === dialog.current) leave(); }}>
    <div className="dsv-layout">
      <button className="dsv-close" aria-label="Fechar ficha" onClick={leave} disabled={pending}><Icon path={mdiClose} size={.9}/></button>
      <Profile sheet={sheet} id={id} edit={!changes && edit} pending={pending}/>
      <div className="dsv-details" inert={discard}>
        {changes ? <SheetEditor initialSkill={initialSkill} sheet={sheet} update={patch=>setChanges(prev=>({...prev,...patch}))}
          pending={pending} dirty={dirty} cancel={leave}
          submit={async()=>{ if (await save(changes)) setChanges(null); }}/> : <>
        <nav aria-label="Seções da ficha">
          {tabs.map(([key,title,items,records]) => <button key={key} aria-pressed={active === key} onClick={() => setActive(key)}>
            {title}{items && <span>{records.length+items.filter(item=>!records.some(r=>r.name===item)).length}</span>}
          </button>)}
        </nav>
        <div className="dsv-content">
          {active === 'summary' && <Summary sheet={sheet} edit={edit}/>}
          {tabs.slice(1).map(([key,title,items,records]) => <section key={key} hidden={active !== key} aria-label={title}>
            {!!records.length && <>
              <h3>{key==='inventory'?'Equipamentos':'Habilidades adquiridas'}</h3>
              <ul>{records.map((item,i)=><li key={i}>{item.name}
                <span>{key==='inventory'?item.quantity && '× '+item.quantity:'Nível '+(item.level || 1)}</span>
              </li>)}</ul>
              <h3>Registros em texto</h3>
            </>}
            <SheetList field={key} items={items} pending={pending} save={patch=>{
              if (key!=='inventory' || !sheet.inventoryItems?.length) return save(patch);
              const lines = [...sheet.inventoryItems.map(item=>item.name),...splitList(patch.inventory)];
              return save({inventory:[...new Set(lines.filter(Boolean))].join('\n')});
            }}/>
          </section>)}
        </div>
        <form className="dsv-evolution" onSubmit={grant}>
          <div aria-live="polite"><Icon path={mdiStarFourPointsOutline} size={1}/><strong>{points}</strong> Pontos de evolução</div>
          <div className="dsv-stepper">
            <button type="button" aria-label="Diminuir quantidade" onClick={() => setAmount(delta-1)}><Icon path={mdiMinus} size={.65}/></button>
            <input type="number" step="1" aria-label="Quantidade de pontos de evolução" value={amount} onChange={e => setAmount(e.target.value)}/>
            <button type="button" aria-label="Aumentar quantidade" onClick={() => setAmount(delta+1)}><Icon path={mdiPlus} size={.65}/></button>
          </div>
          <button className="dsv-gold" disabled={pending || !delta || (delta<0 && !points)}>{pending ? 'Salvando…' : delta < 0 ? 'Remover' : 'Conceder'}</button>
        </form>
        </>}
        {error && <p role="alert">Não foi possível salvar. Tente novamente.</p>}
      </div>
      {discard && <div className="dse-discard" role="alertdialog" aria-label="Descartar alterações?">
        <strong>Descartar alterações?</strong>
        <button autoFocus onClick={()=>setDiscard(false)}>Continuar editando</button>
        <button className="dsv-gold" onClick={()=>{setDiscard(false); setError(false); setChanges(null);}}>Descartar</button>
      </div>}
    </div>
  </dialog>, document.body);
}



