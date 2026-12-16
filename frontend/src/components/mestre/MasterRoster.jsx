import { espiralDie } from '../../utils/espiralDice';
import React, { useState } from 'react';
import Icon from '@mdi/react';
import { mdiArrowRight, mdiMagnify, mdiPin, mdiPinOutline, mdiViewGridOutline, mdiViewListOutline } from '@mdi/js';
import { ATTRIBUTES, integrityMax } from '../../data/espiral';
import { searchMasterSheets } from '../../utils/darknessMaster';
import AbsolutoAgentCard from '../absoluto/AbsolutoAgentCard';

const sheetId = f => String(f.fichaId ?? f.espiralId ?? f.id ?? f.personagem?.id);
const sheetName = p => p.name || p.nome || 'Sem nome';

export function usePinnedSheets(user) {
  const key = 'darkness:pinned:' + (user?.id ?? user?.nome ?? 'local');
  const [ids, setIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return Array.isArray(saved) ? saved : [];
    } catch { return []; }
  });
  const [error, setError] = useState(false);
  function toggle(id) {
    const next = ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
    setIds(next);
    try { localStorage.setItem(key, JSON.stringify(next)); setError(false); }
    catch { setError(true); }
  }
  return { ids, toggle, error };
}

function Vital({ label, current, max, color }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (Number(current) || 0) * 100 / max)) : 0;
  return <span className="dw-vital">{label}<b>{current ?? '—'} <small>/ {max}</small></b>
    <i><i style={{width: percent + '%', background:color}}/></i>
  </span>;
}

function Character({ ficha, open, compact, pinned, toggle }) {
  const p = ficha.personagem || ficha;
  const modern = p.version === 1 && p.attributes && !p.atributos;
  const name = sheetName(p);
  const image = p.profileImage || p.fotoPerfil;
  const [failed, setFailed] = useState(null);
  return <article className="dw-card">
    {!modern && !compact ? <AbsolutoAgentCard ficha={ficha} onAbrir={open}/> :
      <button type="button" className="dw-character" aria-label={'Abrir ficha de ' + name} onClick={() => open(ficha)}>
        <span className="dw-portrait">
          {image && image !== failed ? <img loading="lazy" src={image} alt="" onError={() => setFailed(image)}/> : name[0]}
        </span>
        <span className="dw-identity">
          {p.vertente && <small>{p.vertente}</small>}
          <strong>{name}</strong>
          <span>{[p.player || p.nomeJogador || p.jogador, p.occupation || p.classe].filter(Boolean).join(' · ') || 'Sem identificação'}</span>
        </span>
        {modern && <>
          <span className="dw-stats">{Object.entries(p.attributes).slice(0,4).map(([key, stage]) =>
            <span key={key}>{ATTRIBUTES[key]?.name || key}<b>{espiralDie([4,6,8,10,12][Math.max(1,Math.min(5,Number(stage)||1))-1])}</b></span>)}</span>
          <span className="dw-vitals">
            <Vital label="Integridade" color="#d38b80" current={p.integrity} max={integrityMax(p.attributes.pulso,p.integrityTable)}/>
            <Vital label="Sanidade" color="#88aec8" current={p.sanity} max={10}/>
            <Vital label="Esperança" color="#d4b375" current={p.hope} max={10}/>
          </span>
          <span className="dw-pressure">Pressão · {p.pressure || 0}<Icon path={mdiArrowRight} size={.7}/></span>
        </>}
      </button>}
    <button type="button" className="dw-pin" aria-pressed={pinned} aria-label={(pinned ? 'Desafixar ' : 'Fixar ') + name}
      onClick={() => toggle(sheetId(ficha))}><Icon path={pinned ? mdiPin : mdiPinOutline} size={.73}/></button>
  </article>;
}

export default function MasterRoster({ sheets, pins, open, preview, showAll, loading }) {
  const [query, setQuery] = useState('');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [compact, setCompact] = useState(false);
  const pinned = sheets.filter(f => pins.ids.includes(sheetId(f)));
  const visible = preview ? pinned : searchMasterSheets(onlyPinned ? pinned : sheets, query);
  return <section className={preview ? 'dw-preview' : 'dw-roster'}>
    {preview ? <h2><Icon path={mdiPinOutline} size={.85}/>Personagens fixados<button onClick={showAll}>Ver todos <Icon path={mdiArrowRight} size={.7}/></button></h2> :
      <div className="dw-filters">
        <label><Icon path={mdiMagnify} size={.85}/><input type="search" aria-label="Buscar personagens Darkness" placeholder="Nome, jogador, classe ou ocupação" value={query} onChange={e => setQuery(e.target.value)}/></label>
        <button aria-pressed={onlyPinned} onClick={() => setOnlyPinned(!onlyPinned)}><Icon path={mdiPinOutline} size={.7}/>Fixados ({pinned.length})</button>
        <span role="status">{visible.length} de {sheets.length}</span>
        <div>{[false,true].map(list => <button key={String(list)} aria-label={list ? 'Lista' : 'Grade'} aria-pressed={compact === list} onClick={() => setCompact(list)}><Icon path={list ? mdiViewListOutline : mdiViewGridOutline} size={.83}/></button>)}</div>
      </div>}
    {pins.error && <p role="alert">As alterações nas fichas fixadas só valem até recarregar a página.</p>}
    {visible.length ? <div className={'dw-cards' + (preview || compact ? ' is-list' : '')}>
      {visible.map(f => <Character key={sheetId(f)} ficha={f} open={open} compact={preview || compact} pinned={pins.ids.includes(sheetId(f))} toggle={pins.toggle}/>)}
    </div> : <div className="dw-empty">
      {loading ? 'Carregando fichas…' : preview ? <button onClick={showAll}>Fixe personagens para acompanhar a mesa <Icon path={mdiArrowRight} size={.8}/></button> :
        query || onlyPinned ? <><p>Nenhum personagem encontrado.</p><button onClick={() => { setQuery(''); setOnlyPinned(false); }}>Limpar filtros</button></> : 'Nenhum personagem cadastrado.'}
    </div>}
  </section>;
}

