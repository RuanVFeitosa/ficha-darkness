import React, { useEffect, useRef, useState } from 'react';
import Icon from '@mdi/react';
import { mdiChevronRight, mdiClose, mdiHeartPulse, mdiImageEditOutline, mdiMagnify, mdiShieldAlertOutline, mdiShieldOutline } from '@mdi/js';
import { ordemThreats } from '../../services/ordemThreats';
import threatArt from '../../data/ordemThreatArt.json';
import { normalizeOrdem, ordemId } from '../../services/ordemSheet';
import { readLocalCampaign, removeLocalCampaign, writeLocalCampaign } from '../../services/localCampaignStorage';
import ElementSymbol from '../ordem/ElementSymbol';
import { elementBackdrop } from '../ordem/elementBackdrops';
import { loadCreatures, saveCreature, removeCreature } from '../../services/ordemCustomCreatures';
import OrdemCreatureEditor from './OrdemCreatureEditor';
import '../../styles/OrdemThreats.css';

const groups = [...new Set(ordemThreats.map(threat => threat.group))];
const elements = [...new Set(ordemThreats.map(threat => threat.element).filter(Boolean))];
const displayName = threat => threat.group === 'Criaturas' ? threat.name : threat.name.toLocaleLowerCase('pt-BR');
const originalArt = threat => threatArt[threat.id] ? `/ordem-ameacas/${threat.id}.webp` : null;
// Estas ilustrações do livro incluem o cenário e ocupam a capa inteira.
const scenePages = new Set([206, 209, 211, 224, 230, 237, 238, 246, 254, 261, 265, 271, 274, 282]);
const elementKey = threat => normalizeOrdem(threat.element || 'mundano').toLowerCase();
// Banners em base64 podem ultrapassar o limite de tamanho das variáveis CSS.
function bannerStyle(threat, layers) {
  const banner = threat.draft?.banner;
  return banner ? { backgroundImage: `${layers}, url("${banner}")` } : undefined;
}
const isAttack = action => action.attack ?? action.name.startsWith('AGREDIR');
const creatures = ordemThreats.filter(threat => threat.element);
const storageKey = id => `ordem:arte-ameaca:${id}`;
const allowedImages = ['image/png', 'image/jpeg', 'image/webp', 'image/avif'];

async function readArtwork(file) {
  if (!allowedImages.includes(file.type)) throw new Error('Selecione uma imagem PNG, JPG, WebP ou AVIF.');
  if (file.size > 8 * 1024 * 1024) throw new Error('A imagem deve ter até 8 MB.');
  const reader = new FileReader();
  const url = await new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error('Não foi possível abrir esta imagem.');
  }
  return url;
}

function CreatureCard({ threat, art, expanded, onOpen }) {
  const element = elementKey(threat);
  const scene = threat.draft ? !!art && threat.draft.scene : scenePages.has(threat.page) && art === originalArt(threat);
  const stat = label => threat.stats.find(([name]) => name === label)?.[1].match(/^\d+/)?.[0] ?? '—';
  const hp = stat('PONTOS DE VIDA');
  const defense = stat('DEFESA');
  return <button type="button" className="ot-card ot-creature" data-element={element} data-scene={scene || undefined}
    style={{ '--ot-art': elementBackdrop(element), ...bannerStyle(threat, 'linear-gradient(transparent 32%, #09070a99 60%, #09070aef), linear-gradient(90deg, #09070a33, #09070a55)') }}
    aria-expanded={expanded} aria-controls={expanded ? 'ordem-threat-detail' : undefined} onClick={onOpen}>
    <span className="ot-card-art" aria-hidden="true">
      {art ? <img src={art} alt="" loading="lazy" /> : <ElementSymbol element={threat.element} />}
    </span>
    <span className="ot-card-vd">VD <b>{threat.vd || '—'}</b></span>
    <small><span aria-hidden="true"><ElementSymbol element={threat.element} /></span>{threat.element}</small>
    <strong className="ot-creature-name">{threat.name}</strong>
    <span className="ot-creature-stats">
      <span><Icon path={mdiHeartPulse} size={0.68} aria-hidden="true" />PV <b>{hp}</b></span>
      <span><Icon path={mdiShieldOutline} size={0.68} aria-hidden="true" />Def <b>{defense}</b></span>
      <Icon path={mdiChevronRight} size={0.76} aria-hidden="true" />
    </span>
  </button>;
}

function ThreatCard({ threat, art, expanded, onOpen }) {
  if (threat.element) return <CreatureCard threat={threat} art={art} expanded={expanded} onOpen={onOpen} />;
  return <button className="ot-card" type="button" data-element={elementKey(threat)} aria-expanded={expanded} aria-controls={expanded ? 'ordem-threat-detail' : undefined} onClick={onOpen}>
    <span className="ot-card-art" aria-hidden="true">
      {art ? <img src={art} alt="" loading="lazy" /> : <Icon path={mdiShieldAlertOutline} size={1.5} />}
      {threat.vd && <span className="ot-card-vd">VD {threat.vd}</span>}
    </span>
    <span className="ot-card-info"><strong>{displayName(threat)}</strong><Icon path={mdiChevronRight} size={0.78} aria-hidden="true" /></span>
    <small>{threat.group}</small>
  </button>;
}

function AttributeRow({ entries }) {
  return <dl className="ot-attributes">
    {entries.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
  </dl>;
}

function ActionDescription({ text }) {
  return text.split(/\n(?=[\p{Lu}][\p{Lu} –-]+\n)/u).map((paragraph, index) => {
    const title = paragraph.match(/^[\p{Lu}][\p{Lu} –-]+\n/u)?.[0];
    return <p key={index}>
      {title && <b>{title.trim()} </b>}
      {paragraph.slice(title?.length ?? 0).replace(/\s+/g, ' ')}
    </p>;
  });
}

function ActionList({ actions }) {
  return actions.map((action, index) => {
    const attack = isAttack(action);
    return <div className="ot-action" key={action.name + index}>
      <h5>{action.type && <span>{action.type}</span>} {action.name}</h5>
      {attack ? action.text.split('\n').map((line, lineIndex) => {
        const title = line.match(/^(.+?) ((?:Corpo a corpo|À distância|Distância)\b.*)$/i);
        return <p key={lineIndex}>{title ? <><b>{title[1]}</b> <em>{title[2]}</em></>
          : line.split(/\b(TESTE|DANO)\b/gi).map((part, partIndex) => partIndex % 2 ? <b key={partIndex}>{part}</b> : part)}</p>;
      }) : action.attack === false ? <p className="ot-custom-text">{action.text}</p> : <ActionDescription text={action.text} />}
    </div>;
  });
}

function StatRow({ label, text }) {
  const senses = label === 'SENTIDOS' && text.match(/^PERCEPÇÃO\nINICIATIVA\n([^\n]+)\n([^\n]+)(?:\n([\s\S]+))?$/);
  const defense = label === 'DEFESA' && text.match(/^(\d+|—) FORTITUDE\nREFLEXOS\nVONTADE\n([^\n]+)\n([^\n]+)\n([^\n]+)$/);
  return <div className="ot-stat" data-stat={label}><dt>{label}</dt><dd>
    {senses ? <div className="ot-senses"><span><strong>Percepção</strong> {senses[1]}</span><span><strong>Iniciativa</strong> {senses[2]}</span>{senses[3] && <span className="ot-sense-note">{senses[3]}</span>}</div>
      : defense ? <div className="ot-defense"><b>{defense[1]}</b><div><strong>Fortitude</strong> {defense[2]}<br /><strong>Reflexos</strong> {defense[3]}<br /><strong>Vontade</strong> {defense[4]}</div></div>
      : text}
  </dd></div>;
}

function StatBlock({ threat, titleId = 'ordem-threat-name' }) {
  const attackActions = threat.abilities?.filter(isAttack);
  const otherActions = threat.abilities?.filter(action => !isAttack(action));
  const attributesIndex = threat.stats?.findIndex(([label]) => ['PERÍCIAS', 'DESLOCAMENTO'].includes(label)) ?? -1;
  const statsBeforeAttributes = attributesIndex < 0 ? threat.stats : threat.stats.slice(0, attributesIndex);
  const heading = <header className="ot-sheet-heading">
      <div className="ot-title-banner" style={bannerStyle(threat, 'linear-gradient(100deg, #09070acd, #09070a38 70%, #09070adb)')}>
        <div className="ot-title-name">
          {threat.element && <span className="ot-title-symbol" aria-hidden="true"><ElementSymbol element={threat.element} /></span>}
          <div>
            <h3 id={titleId}>{displayName(threat)}</h3>
            <p>{[threat.element, threat.type, threat.size].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        {threat.vd && <div className="ot-vd"><span>VD</span><strong>{threat.vd}</strong></div>}
      </div>
    </header>;
  return <article className="ot-sheet" data-element={elementKey(threat)} style={threat.element ? { '--ot-art': elementBackdrop(elementKey(threat)) } : undefined} aria-labelledby={titleId}>
    {heading}
    {threat.text ? <section className="ot-hazard"><h4>Regras do perigo</h4><p>{threat.text}</p></section> :
      <div className={`ot-sheet-columns${otherActions.length ? ' ot-has-actions' : ''}`}>
        <div>
          <h4>Estatísticas</h4>
          <dl aria-label="Estatísticas" className="ot-stats">
            {statsBeforeAttributes.map(([label, text], index) => <StatRow key={label + index} label={label} text={text} />)}
            {threat.attributes.length > 0 && <div className="ot-stat"><dt>Atributos</dt><dd><AttributeRow entries={threat.attributes} /></dd></div>}
            {attributesIndex >= 0 && threat.stats.slice(attributesIndex).map(([label, text], index) => <StatRow key={label + index} label={label} text={text} />)}
          </dl>
          {attackActions.length > 0 && <section className="ot-actions ot-attacks" aria-label="Ataques"><h4>Ataques</h4><ActionList actions={attackActions} /></section>}
        </div>
        {otherActions.length > 0 && <section className="ot-actions" aria-label="Ações e habilidades">
          <h4>Ações e habilidades</h4>
          <ActionList actions={otherActions} />
        </section>}
      </div>}
    <footer>{threat.draft ? 'Criatura do mestre' : <>Livro de regras v1.3 · pág. {threat.page}{threat.group === 'Criaturas' && !threat.vd && ' · VD ilegível na extração'}</>}</footer>
  </article>;
}

export default function OrdemThreats({ mestreId, onImagemFundo, podeEditarImagem = true }) {
  const [created, setCreated] = useState([]);
  const [editing, setEditing] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const [syncing, setSyncing] = useState(Boolean(mestreId));
  const [refresh, setRefresh] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [group, setGroup] = useState('Criaturas');
  const [element, setElement] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [customArt, setCustomArt] = useState({});
  const [loadingArt, setLoadingArt] = useState(true);
  const [savingArt, setSavingArt] = useState(false);
  const [artFeedback, setArtFeedback] = useState(null);
  const detail = useRef(null);
  const selectedCard = useRef(null);
  const fileInput = useRef(null);
  const search = normalizeOrdem(query.trim()).toLowerCase();
  const matches = [...created, ...ordemThreats].filter(threat => threat.group === group && (!element || threat.element === element) &&
    normalizeOrdem(threat.name).toLowerCase().includes(search));
  const active = matches.find(threat => threat.id === selected);
  const activeArt = active ? active.draft?.art || customArt[active.id] || originalArt(active) : null;

  useEffect(() => {
    if (!mestreId) return;
    let mounted = true;
    setSyncing(true);
    setCatalogError('');
    loadCreatures(mestreId).then(items => {
      if (mounted) setCreated(items);
    }).catch(error => {
      if (mounted) setCatalogError(error.message);
    }).finally(() => {
      if (mounted) setSyncing(false);
    });
    return () => { mounted = false; };
  }, [mestreId, refresh]);

  async function saveDraft(draft) {
    const id = draft.id || 'custom-' + ordemId();
    const saved = await saveCreature(mestreId, { ...draft, id });
    setCreated(current => [saved, ...current.filter(item => item.id !== id)]);
    setEditing(null);
    setCatalogError('');
    setElement('');
    setQuery('');
    openThreat(id);
  }

  async function deleteCreature() {
    if (!window.confirm(`Excluir “${active.name}” da sua conta em todos os dispositivos?`)) return;
    setDeleting(true);
    try {
      await removeCreature(mestreId, active.draft);
      setCreated(current => current.filter(item => item.id !== active.id));
      setSelected(null);
      setCatalogError('');
    } catch (error) {
      setCatalogError(error.message);
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    if (!podeEditarImagem) return undefined;
    let mounted = true;
    Promise.all(creatures.map(async threat => {
      const art = await readLocalCampaign(storageKey(threat.id)).catch(() => null);
      return [threat.id, art];
    })).then(entries => {
      if (!mounted) return;
      setCustomArt(Object.fromEntries(entries.filter(([, art]) => typeof art === 'string' && art.startsWith('data:image/'))));
      setLoadingArt(false);
    });
    return () => { mounted = false; };
  }, [podeEditarImagem]);

  useEffect(() => {
    onImagemFundo?.(activeArt);
    return () => onImagemFundo?.(null);
  }, [activeArt, onImagemFundo]);

  async function updateArt(id, file) {
    if (savingArt) return;
    setSavingArt(true);
    setArtFeedback(null);
    try {
      const art = file ? await readArtwork(file) : null;
      if (art) await writeLocalCampaign(storageKey(id), art);
      else await removeLocalCampaign(storageKey(id));
      setCustomArt(current => ({ ...current, [id]: art }));
      setArtFeedback({ id, message: art ? 'Imagem atualizada neste navegador.' : 'Imagem original restaurada.' });
    } catch (error) {
      setArtFeedback({ id, message: error.message || 'Não foi possível salvar a imagem.', error: true });
    } finally {
      setSavingArt(false);
    }
  }

  function openThreat(id) {
    setSelected(id);
    requestAnimationFrame(() => {
      if (detail.current) detail.current.scrollTop = 0;
      selectedCard.current = detail.current?.parentElement.querySelector('.ot-card[aria-expanded="true"]');
      selectedCard.current?.scrollIntoView?.({ block: 'nearest' });
      detail.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView?.({ block: 'start' });
    });
  }

  function closeThreat() {
    setSelected(null);
    requestAnimationFrame(() => selectedCard.current?.focus());
  }

  return <section className="master-order-panel ot-panel" aria-labelledby="ordem-threats-title">
    <div className="ot-heading">
      <h2 id="ordem-threats-title">Ameaças de Ordem Paranormal</h2>
      <span aria-live="polite">{matches.length} {matches.length === 1 ? 'ameaça' : 'ameaças'}</span>
      {mestreId && group === 'Criaturas' && <button type="button" className="ot-add" disabled={deleting || syncing} onClick={() => setEditing({})}>+ Nova criatura</button>}
    </div>
    {syncing && <p role="status">Sincronizando criaturas da sua conta…</p>}
    {catalogError && <div className="ot-detail-toolbar" role="alert">{catalogError}
      <button type="button" onClick={() => setRefresh(n => n + 1)}>Tentar novamente</button>
    </div>}
    {editing && <OrdemCreatureEditor existing={editing.draft} elements={elements} readArtwork={readArtwork}
      accept={allowedImages.join(',')} onClose={() => setEditing(null)} onSave={saveDraft}>
      {preview => <>
        <div className="oce-card" inert><CreatureCard threat={preview} art={preview.draft.art} /></div>
        <StatBlock threat={preview} titleId="oce-name" />
      </>}
    </OrdemCreatureEditor>}
    <div className="ot-toolbar">
      <div className="master-areas ot-groups" role="group" aria-label="Tipos de ameaça">
        {groups.map(name => <button key={name} type="button" aria-pressed={group === name} onClick={() => { setGroup(name); setElement(''); setQuery(''); setSelected(null); }}>{name}</button>)}
      </div>
      <div className="ot-filters">
        <label><Icon path={mdiMagnify} size={0.82} aria-hidden="true" /><input type="search" aria-label="Buscar ameaça" placeholder="Buscar ameaça" value={query} onChange={event => setQuery(event.target.value)} /></label>
        {group === 'Criaturas' && <select aria-label="Elemento" value={element} onChange={event => setElement(event.target.value)}>
          <option value="">Todos os elementos</option>{elements.map(name => <option key={name}>{name}</option>)}
        </select>}
      </div>
    </div>
    <div className={`ot-layout${active ? ' ot-layout-open' : ''}`}>
      <div className="ot-directory">
        {matches.length ? <ul aria-label="Fichas de ameaças">
          {matches.map(threat => <li key={threat.id}>
            <ThreatCard threat={threat} art={threat.draft?.art || customArt[threat.id] || originalArt(threat)} expanded={active?.id === threat.id} onOpen={() => openThreat(threat.id)} />
          </li>)}
        </ul> : <div className="ot-empty"><p role="status">Nenhuma ameaça encontrada.</p>
          <button type="button" onClick={() => { setElement(''); setQuery(''); setSelected(null); }}>Limpar filtros</button>
        </div>}
      </div>
      {active && <section id="ordem-threat-detail" className="ot-detail" aria-label="Detalhes da ameaça" ref={detail} tabIndex={-1} onKeyDown={event => { if (event.key === 'Escape') closeThreat(); }}>
        <div className="ot-detail-toolbar">
          {active.draft && <>
            <button type="button" disabled={deleting || syncing} onClick={() => setEditing(active)}>Editar criatura</button>
            <button type="button" disabled={deleting || syncing} onClick={deleteCreature}>Excluir criatura</button>
          </>}
          {!active.draft && active.element && podeEditarImagem && <>
            <input ref={fileInput} type="file" hidden accept={allowedImages.join(',')} onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) updateArt(active.id, file);
            }} />
            <button type="button" disabled={loadingArt || savingArt} onClick={() => fileInput.current?.click()}><Icon path={mdiImageEditOutline} size={0.75} /> Trocar imagem</button>
            {customArt[active.id] && <button type="button" disabled={savingArt} onClick={() => updateArt(active.id)}>Restaurar original</button>}
          </>}
          <button type="button" className="ot-close" onClick={closeThreat}><Icon path={mdiClose} size={0.75} /> Fechar ficha</button>
        </div>
        {artFeedback?.id === active.id && <p className="ot-art-feedback" role={artFeedback.error ? 'alert' : 'status'}>{artFeedback.message}</p>}
        <StatBlock key={active.id} threat={active} />
      </section>}
    </div>
  </section>;
}
