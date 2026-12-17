import CollectionBanners from '../components/ordem/CollectionBanners';
import { syncHorrorTrail } from '../services/ordemTrails';
import { syncSurvivor } from '../services/ordemSurvivor';
import TrailPicker from '../components/ordem/TrailPicker';
import { AnimatedDetails, Reveal } from '../components/ordem/Disclosure';
import React, { useEffect, useRef, useState } from 'react';
import Icon from '@mdi/react';
import { mdiViewGridOutline, mdiFormatListBulleted, mdiDragVertical, mdiPencilOutline, mdiHeartPulse, mdiBrain, mdiLightningBolt, mdiFire } from '@mdi/js';
import { mdiArrowLeft, mdiBookOpenOutline, mdiBriefcaseOutline, mdiDiceD20Outline, mdiDiceMultipleOutline, mdiFileDocumentOutline, mdiPlus, mdiShieldOutline, mdiSwordCross, mdiTriangleOutline } from '@mdi/js';
import {
  attributes, ensureDetermination, experienceLevel, initialDetermination, isSurvivor, newOrdemSheet,
  normalizeOrdem, ordemId, ordemTestPool, readOrdemSheets, resources, rituals, rollOrdemDamage,
  rollOrdemTest, skills, survivorStage, writeOrdemSheets,
} from '../services/ordemSheet';
import '../styles/FichaOrdem.css';
import '../styles/CondicoesProfile.css';
import { compressProfileImage } from '../services/imageCompression';
import AnimatedTokenImage from '../components/tokens/AnimatedTokenImage';
import { AgathaPowers, Conditions, Powers } from '../components/ordem/SheetManagement';
import OrdemRooms from '../components/ordem/OrdemRooms';
import OrdemThemes, { OrdemPortraitTheme, OrdemWorkspaceSigil, ordemThemeStyle } from '../components/ordem/OrdemThemes';
import ElementSymbol from '../components/ordem/ElementSymbol';
import OrdemRollResult from '../components/ordem/OrdemRollResult';
import OrdemInventory, { ItemSummary } from '../components/ordem/OrdemInventory';
import OrdemCounters from '../components/ordem/OrdemCounters';
import ParanormalFilters from '../components/ordem/ParanormalFilters';
import '../styles/OrdemDossier.css';
import { ritualRolls } from '../services/ordemRitualDice';
import { readLocalCampaign, writeLocalCampaign } from '../services/localCampaignStorage';
import OrdemTabletopEntry from '../components/ordem/OrdemTabletopEntry';

const sections = [
  ['Visão geral', mdiDiceD20Outline], ['Personalização', mdiTriangleOutline], ['Anotações', mdiFileDocumentOutline],
];
const overviewSections = [
  ['Perícias', mdiDiceD20Outline], ['Combate', mdiSwordCross], ['Habilidades', mdiBookOpenOutline],
  ['Inventário', mdiBriefcaseOutline], ['Rituais', mdiTriangleOutline],
];
const grades = ['Destreinado', 'Treinado', 'Veterano', 'Expert'];
const signed = value => value < 0 ? String(value) : `+${value}`;

function SkillForm({ skill, entries, onSave, onCancel }) {
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get('name').trim();
    if (!name) return setError('Informe o nome da perícia.');
    if (entries.some(entry => entry.id !== skill?.id && normalizeOrdem(entry.name) === normalizeOrdem(name))) {
      return setError('Já existe uma perícia com esse nome.');
    }
    onSave({ name, ...(!skill || skill.custom ? { attribute: data.get('attribute') } : {}) });
  }
  return <form className="os-skill-form" onSubmit={submit}>
    <label>Nome da perícia<input autoFocus name="name" maxLength={60} required defaultValue={skill?.name}
      onChange={() => setError('')} onKeyDown={event => { if (event.key === 'Escape') onCancel(); }} /></label>
    {(!skill || skill.custom) && <label>Atributo base<select name="attribute" defaultValue={skill?.attribute ?? 'AGI'}>
      {Object.entries(attributes).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
    </select></label>}
    <div className="os-actions">
      <button type="submit">Salvar perícia</button>
      <button type="button" onClick={onCancel}>Cancelar</button>
    </div>
    {error && <span role="alert" className="os-error">{error}</span>}
  </form>;
}

function TestModifier({ code, label, value, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef(null);
  const trigger = useRef(null);
  const dice = code === 'dice';
  const limit = dice ? 20 : 99;
  useEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (!wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  return <div ref={wrapper} data-modifier={code} data-active={value !== 0} onKeyDown={event => {
    if (open && (event.key === 'Escape' || (event.key === 'Enter' && event.target.tagName === 'INPUT'))) {
      event.preventDefault();
      setOpen(false);
      trigger.current.focus();
    }
  }}>
    <button type="button" ref={trigger} className="os-modifier-toggle" aria-expanded={open}
      aria-label={`Ajustar ${label}: ${signed(value)}`} title={`${label}: ${signed(value)}`} onClick={() => setOpen(!open)}>
      {dice ? <Icon path={mdiDiceMultipleOutline} size={1} aria-hidden="true" />
        : value ? signed(value) : <Icon path={mdiPlus} size={.7} aria-hidden="true" />}
    </button>
    <Reveal floating>{open && <div className="os-modifier-editor">
      <span>{label}</span>
      <button type="button" aria-label={`Diminuir ${label}`} disabled={value <= -limit} onClick={() => onChange(value - 1)}>−</button>
      <input type="number" aria-label={label} min={-limit} max={limit} value={value}
        onFocus={event => event.target.select()}
        onChange={event => onChange(Math.max(-limit, Math.min(limit, Math.trunc(Number(event.target.value)))))} />
      <button type="button" aria-label={`Aumentar ${label}`} disabled={value >= limit} onClick={() => onChange(value + 1)}>+</button>
    </div>}</Reveal>
  </div>;
}

function NumberField({ label, caption, value, onChange, min = 0, max = 999 }) {
  return <label>{caption ?? label}<input aria-label={caption ? label : undefined} type="number" min={min} max={max} value={value} onChange={event => {
    const value = Number(event.target.value);
    if (Number.isFinite(value)) onChange(Math.max(min, Math.min(max, Math.trunc(value))));
  }} /></label>;
}

function TextField({ label, value, onChange, placeholder }) {
  return <label>{label}<input value={value} maxLength={100} placeholder={placeholder} onChange={event => onChange(event.target.value)} /></label>;
}

const criticalResource = { pv: 'Morrendo', san: 'Enlouquecendo' };
const resourceIcons = { pv: mdiHeartPulse, san: mdiBrain, pe: mdiLightningBolt, pd: mdiFire };
const conditionAliases = {
  morrendo: 'estado-critico', enlouquecendo: 'confuso', perturbado: 'desorientado',
  fraco: 'enfraquecido', exausto: 'exaurido', fatigado: 'exaurido',
  petrificado: 'petrificante', agarrado: 'restrito', enredado: 'restrito',
  imovel: 'restrito', vulneravel: 'exposto', apavorado: 'intimidado',
  machucado: 'sangrando', doente: 'infectado', enjoado: 'intoxicado',
};

function automaticConditions(sheet) {
  return Object.entries(criticalResource).filter(([code]) => {
      if (code === 'san' && sheet.horrorRules?.determination) return false;
      const resource = sheet.resources[code];
      return resource.max > 0 && resource.current === 0;
    }).map(([, name]) => name);
}

function PortraitConditions({ sheet, children }) {
  const active = [...(sheet.conditionManager?.active ?? []), ...automaticConditions(sheet)];
  const effects = [...new Set(active.map(name => {
    const key = normalizeOrdem(name).replace(/\s+/g, '-');
    return conditionAliases[key] ?? key;
  }))];
  return <>
    <span className={['os-portrait-condition-image', 'portrait-condition', ...effects].join(' ')}>{children}</span>
    {effects.map(effect => <span key={effect} aria-hidden="true" className={`os-portrait-condition-layer portrait-condition ${effect}`}>
      <span className="profile-overlay" />
    </span>)}
  </>;
}

function Resource({ code, name, value, onChange, rounds = 0, onRoundsChange }) {
  const [resourceChange, setResourceChange] = useState(null);
  const [draft, setDraft] = useState({});
  const condition = criticalResource[code];
  const showRounds = Boolean(condition && value.current === 0 && value.max > 0);
  const pointsPerSegment = Math.max(1, Math.ceil(value.max / 60));
  const segmentCount = Math.ceil(value.max / pointsPerSegment);
  const temporarySegmentCount = Math.ceil(value.temp / Math.max(1, Math.ceil(value.temp / 60)));
  const total = value.current + value.temp;
  function update(key, next) {
    const updated = { ...value, [key]: next };
    if (key === 'current') {
      const spent = Math.max(0, total - next);
      updated.temp = Math.max(0, value.temp - spent);
      updated.current = next - updated.temp;
    }
    updated.current = Math.max(0, Math.min(updated.current, updated.max));
    const delta = updated.current + updated.temp - total;
    if (delta) {
      setResourceChange(previous => ({ delta, id: (previous?.id ?? 0) + 1 }));
    }
    onChange(updated);
  }

  function inlineValue(key, label, max, current = value[key]) {
    return <input type="number" min={0} max={max} aria-label={label}
      style={{ '--digits': Math.max(1, String(draft[key] ?? current).length) }}
      value={draft[key] ?? current} onFocus={event => event.target.select()}
      onChange={event => setDraft({ [key]: event.target.value })} onBlur={() => {
        const number = Number(draft[key]);
        if (draft[key] !== undefined && draft[key] !== '' && Number.isFinite(number)) {
          update(key, Math.max(0, Math.min(max, Math.trunc(number))));
        }
        setDraft({});
      }} onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setDraft({});
      }} />;
  }

  return <section className="os-resource" data-resource={code}>
    <Icon path={resourceIcons[code]} className="os-resource-mark" aria-hidden="true" />
    <header><span><b aria-hidden="true">{code.toUpperCase()}</b>{name}</span>
      <label className="os-resource-temp">Temp. {inlineValue('temp', `Temp. ${code.toUpperCase()}`, 999)}</label>
    </header>
    <div className="os-resource-line">
    <div className="os-meter" role="group" aria-label={name}>
      <button type="button" aria-label={`Reduzir ${name}`} disabled={!total} onClick={() => update('current', total - 1)}>−</button>
      <div className="os-resource-number">
        {inlineValue('current', `Valor atual de ${name}`, value.max + value.temp, total)}
        <small> / {inlineValue('max', `Máx. ${code.toUpperCase()}`, 999)}</small>
      </div>
      <button type="button" aria-label={`Aumentar ${name}`} disabled={value.current >= value.max} onClick={() => update('current', total + 1)}>+</button>
      {resourceChange && <span key={resourceChange.id} aria-hidden="true" className="os-resource-change"
        data-direction={resourceChange.delta > 0 ? 'gain' : 'loss'} onAnimationEnd={() => setResourceChange(null)}>
        {resourceChange.delta > 0 ? '+' : '−'}{Math.abs(resourceChange.delta)}
      </span>}
    </div>
    {condition && <div className="os-round-indicator" data-visible={showRounds} aria-hidden={!showRounds}>
      <div className="os-round-indicator-inner">
        <span>{condition}</span>
        <div className="os-round-dots" role="group" aria-label={`Turnos em ${condition}: ${rounds}/3`}>
          {[1, 2, 3].map(turn => (
            <button type="button" key={turn} aria-label={`${condition}: ${turn} de 3 turnos`}
              aria-pressed={turn <= rounds} disabled={!showRounds}
              onClick={() => onRoundsChange(turn === rounds ? turn - 1 : turn)} />
          ))}
        </div>
      </div>
    </div>}
    </div>
    {(segmentCount > 0 || temporarySegmentCount > 0) && <div className="os-resource-segments" role="group"
      aria-label={`Segmentos de ${name}${value.temp ? `, ${value.temp} pontos temporários` : ''}`}>
      {Array.from({ length: segmentCount }, (_, index) => {
        const start = index * pointsPerSegment;
        const capacity = Math.min(pointsPerSegment, value.max - start);
        const fill = Math.max(0, Math.min(1, (value.current - start) / capacity));
        const target = start + capacity;
        return <button type="button" key={index} aria-label={`Definir ${name} em ${target}`}
          onClick={() => update('current', target)} style={{ '--os-segment-fill': `${fill * 100}%` }} />;
      })}
      {Array.from({ length: temporarySegmentCount }, (_, index) => (
        <span className="os-resource-temp-segment" key={`temp-${index}`} aria-hidden="true" />
      ))}
    </div>}
  </section>;
}

function AttackForm({ onAdd }) {
  const [name, setName] = useState('');
  const [detail, setDetail] = useState('');
  const [skill, setSkill] = useState('Luta');
  return <form className="os-entry-form" onSubmit={event => {
    event.preventDefault();
    if (!name.trim()) return;
    onAdd({ id: ordemId(), name: name.trim(), detail: detail.trim(), skill });
    setName('');
    setDetail('');
  }}>
    <TextField label="Ataque" value={name} onChange={setName} placeholder="Nome do ataque" />
    <TextField label="Dano" value={detail} onChange={setDetail} placeholder="Ex.: 2d6+3" />
    <label>Perícia<select value={skill} onChange={event => setSkill(event.target.value)}><option>Luta</option><option>Pontaria</option></select></label>
    <button className="os-accent" disabled={!name.trim()}><Icon path={mdiPlus} size={0.7} /> Adicionar</button>
  </form>;
}

function Attacks({ entries, inventory, onChange, rollSkill, showDamage }) {
  return <div className="os-combat-attacks">
    <h3 className="os-attack-title">Ataques <span>{entries.length}</span></h3>
    {entries.map(entry => {
      const weapon = entry.catalogKey
        ? inventory.find(item => item.catalogKey === entry.catalogKey)
        : inventory.find(item => item.type === 'arma' && normalizeOrdem(item.name) === normalizeOrdem(entry.name));
      return <AnimatedDetails key={entry.id} className="os-inventory-item os-attack-card">
        <ItemSummary item={weapon ?? entry} attack={entry} />
        <div className="os-actions">
          <button type="button" onClick={() => rollSkill(entry.skill, entry.name)}>
            <Icon path={mdiDiceD20Outline} size={.8} />Atacar
          </button>
          <button type="button" disabled={!entry.detail} onClick={() => showDamage(entry)}>
            <Icon path={mdiDiceMultipleOutline} size={.8} />Rolar dano
          </button>
          <button type="button" aria-label={`Remover ${entry.name}`} onClick={() => onChange(entries.filter(item => item.id !== entry.id))}>Remover</button>
        </div>
      </AnimatedDetails>;
    })}
    <AnimatedDetails className="os-attack-form" open={!entries.length}>
      <summary>Adicionar ataque</summary>
      <AttackForm onAdd={entry => onChange([...entries, entry])} />
    </AnimatedDetails>
  </div>;
}
function Rituals({ known, onChange, dt, rollSkill, onRoll, catalog = false, onOpenCatalog }) {
  const [query, setQuery] = useState('');
  const [element, setElement] = useState('');
  const [circle, setCircle] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [source, setSource] = useState('Todas');
  const visible = rituals.filter(ritual => (source === 'Todas' || (ritual.source || 'Livro Base') === source) && (catalog !== known.includes(ritual.name))
    && (!element || ritual.element.toUpperCase() === element.toUpperCase()) && (!circle || ritual.circle === circle)
    && normalizeOrdem(ritual.name).includes(normalizeOrdem(query.trim())));

  return <>
    <div className="os-work-heading"><div><h2>Rituais</h2><p>{known.length} na ficha</p></div><div className="os-ritual-dt"><strong>{dt}</strong><small>DT de ritual</small></div><button type="button" onClick={() => rollSkill('Ocultismo')}>Ocultismo</button></div>
    {!catalog && <button type="button" className="os-accent os-catalog" onClick={onOpenCatalog}>Consultar catálogo</button>}
    <CollectionBanners label="Coleções de rituais" value={source} onChange={setSource} />
    <div className="os-paranormal-toolbar">
      <label>Buscar ritual<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <ParanormalFilters element={element} onElementChange={setElement} circle={circle} onCircleChange={setCircle} />
    </div>
    {visible.length === 0 && <p className="os-muted">{known.length || catalog ? 'Nenhum ritual corresponde aos filtros.' : 'Abra o catálogo para adicionar os rituais do agente.'}</p>}
    <div className="os-rituals">
      {visible.map(ritual => {
        const learned = known.includes(ritual.name);
        const open = Boolean(expanded[ritual.name]);
        const versions = ['Normal', ...ritual.variants.map(variant => variant.label)];
        return <div className="os-ritual-item" key={ritual.name} data-element={ritual.element}
          style={{ '--ritual-texture': `url("/ordem-texturas/${ritual.element.toLowerCase()}.jpg")` }}>
          <button className="os-ritual-toggle" type="button" aria-expanded={open}
            onClick={() => setExpanded(current => ({ ...current, [ritual.name]: !current[ritual.name] }))}>
            <ElementSymbol element={ritual.element} />
            <span className="os-ritual-heading">
              <span className="os-ritual-name"><small>{['I', 'II', 'III', 'IV'][ritual.circle - 1]}</small><strong>{ritual.name}</strong></span>
              <small className="os-ritual-meta">{ritual.element}{catalog && learned ? ' · Na ficha' : ''}</small>
            </span>
          </button>
          <Reveal>{(!catalog || open) && <div className="os-ritual-variants">
            {versions.flatMap(label => {
              const [name, cost] = label.split(/\s*\(/);
              const rolls = ritualRolls(ritual.name, ['normal', 'discente', 'verdadeiro'].indexOf(name.toLowerCase()));
              if (!rolls.length) return versions.length > 1 ? [<span key={label}><b>{cost?.replace(/\)$/, '')}</b><small>{name}</small></span>] : [];
              return rolls.map(({ expression, effect }) => (
                <button key={`${label}:${expression}:${effect}`} type="button"
                  aria-label={`Rolar ${ritual.name} · ${name} · ${expression}${effect ? ` · ${effect}` : ''}`}
                  onClick={() => onRoll(ritual.name, name, expression, effect, ritual.element)}>
                  <b>{expression}</b><small>{name}</small>{effect && <small>{effect}</small>}
                </button>
              ));
            })}
          </div>}</Reveal>
          <Reveal>{open && <div className="os-ritual-expanded">
            <article className="os-ritual-card" aria-label={`Detalhes de ${ritual.name}`}>
                  {ritual.fields.length > 0 && <dl>
                    {ritual.fields.map(({ label, value }, index) => (
                      <div key={index}><dt>{label}:</dt><dd>{value}</dd></div>
                    ))}
                  </dl>}
              {ritual.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              {ritual.variants.map(({ label, paragraphs }, index) => (
                <section key={index}>
                  <p><strong>{label}:</strong> {paragraphs[0]}</p>
                  {paragraphs.slice(1).map((paragraph, position) => <p key={position}>{paragraph}</p>)}
                </section>
              ))}
            </article>
            <button type="button" onClick={() => onChange(learned ? known.filter(name => name !== ritual.name) : [...known, ritual.name])}>{learned ? 'Remover da ficha' : 'Adicionar à ficha'}</button>
          </div>}</Reveal>
        </div>;
      })}
    </div>
  </>;
}

export default function FichaOrdem(props) {
  const params = new URLSearchParams(window.location.search);
  if (params.get('embed') !== 'mesa') return <OrdemSheet {...props} />;

  const id = params.get('agente');
  let sheets = [];
  try { sheets = readOrdemSheets(); } catch {}
  if (!id || !sheets.some(sheet => sheet.id === id)) {
    return <main className="ordem-sheet os-tabletop-sheet"><div className="os-shell">
      <h1>Ficha indisponível neste navegador</h1>
      <p>Abra a mesa no navegador onde você salvou este agente ou selecione outra ficha vinculada.</p>
    </div></main>;
  }
  return <OrdemSheet key={id} embeddedId={id} initialSheets={sheets} />;
}

function OrdemSheet({ backHref = '/', jogadorOrigem, embeddedId, initialSheets }) {
  const [sheets, setSheets] = useState(() => {
    if (initialSheets) return initialSheets;
    let saved = [];
    try { saved = readOrdemSheets(); } catch {}
    if (saved.some(sheet => !jogadorOrigem || sheet.jogadorOrigem === jogadorOrigem)) return saved;
    const draft = newOrdemSheet();
    return [...saved, jogadorOrigem ? { ...draft, jogadorOrigem } : draft];
  });
  const availableSheets = jogadorOrigem ? sheets.filter(sheet => sheet.jogadorOrigem === jogadorOrigem) : sheets;
  const [activeId, setActiveId] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('agente');
    return embeddedId ?? availableSheets.find(sheet => sheet.id === requested)?.id ?? availableSheets[0].id;
  });
  const [section, setSection] = useState('Visão geral');
  const [overviewSection, setOverviewSection] = useState('Perícias');
  const [roomsEntry, setRoomsEntry] = useState(null);
  const [roomsReturn, setRoomsReturn] = useState('Visão geral');
  const isOverview = section === 'Visão geral';
  const visibleSection = isOverview ? overviewSection : section;
  const [editing, setEditing] = useState(false);
  const sheetsRef = useRef(sheets);
  const portraitInput = useRef(null);
  const activePortraitId = useRef(activeId);
  const [storedPortrait, setStoredPortrait] = useState(null);
  const [portraitBusy, setPortraitBusy] = useState(false);
  const [portraitError, setPortraitError] = useState('');
  const [trainedOnly, setTrainedOnly] = useState(false);
  const [skillEditor, setSkillEditor] = useState(null);
  const [editSkills, setEditSkills] = useState(false);
  const [skillQuery, setSkillQuery] = useState('');
  const [combatSkillQuery, setCombatSkillQuery] = useState('');
  const [combatTab, setCombatTab] = useState('Ataques');
  const [diceBonus, setDiceBonus] = useState(0);
  const [testBonuses, setTestBonuses] = useState({});
  const inCombat = visibleSection === 'Combate';
  const [roll, setRoll] = useState(null);
  const rollSequence = useRef(0);
  const publishRoll = result => setRoll({ ...result, id: ++rollSequence.current });
  const [saveError, setSaveError] = useState(false);
  const sheet = sheets.find(item => item.id === activeId);
  const portrait = storedPortrait?.id === activeId ? storedPortrait.image : sheet.portrait;

  useEffect(() => {
    let active = true;
    readLocalCampaign(`ordem:retrato:${activeId}`).then(image => {
      if (active && typeof image === 'string') {
        setStoredPortrait(current => current?.id === activeId ? current : { id: activeId, image });
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [activeId]);
  const defenseEquipment = sheet.defenseEquipment ?? 0;
  const defense = 10 + sheet.attributes.AGI + defenseEquipment + sheet.defenseBonus;
  const fortitude = sheet.skills.Fortitude;
  const reflexes = sheet.skills.Reflexos;
  const block = fortitude?.rank ? fortitude.rank + fortitude.extra : null;
  const dodge = reflexes?.rank ? defense + reflexes.rank + reflexes.extra : null;
  const title = sheet.nome.trim() || 'Novo agente';

  async function save(next) {
    sheetsRef.current = next;
    setSheets(next);
    try {
      const commit = writeOrdemSheets(next);
      if (commit) await commit;
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }

  useEffect(() => {
    const current = sheetsRef.current;
    const active = current.find(item => item.id === activeId);
    const synced = ensureDetermination(syncSurvivor(syncHorrorTrail(active)));
    if (synced !== active) save(current.map(item => item === active ? synced : item));
  }, [activeId]);

  function update(key, value) {
    patchSheet({ [key]: value });
  }

  function patchSheet(changes) {
    let current = sheetsRef.current;
    if (embeddedId) {
      try {
        current = readOrdemSheets();
        if (!current.some(item => item.id === activeId)) throw new Error();
      } catch {
        setSaveError(true);
        return;
      }
    }
    save(current.map(item => {
      if (item.id !== activeId) return item;
      const updated = { ...item, ...changes };
      const pd = item.resources.pd;
      if (pd?.max > 0 && isSurvivor(item) && isSurvivor(updated) && (changes.survivorStage || changes.attributes)) {
        const delta = initialDetermination(updated).max - initialDetermination(item).max;
        if (delta) {
          const max = Math.max(1, pd.max + delta);
          updated.resources = { ...updated.resources, pd: { ...pd, max, current: Math.max(0, Math.min(max, pd.current + delta)) } };
        }
      }
      if (item.horrorRules?.experience && changes.rituals && !changes.survivorStage) {
        const learned = new Set(changes.rituals.filter(name => !item.rituals.includes(name)));
        updated.nex = Math.min(99, updated.nex + rituals.reduce((sum, ritual) => sum + (learned.has(ritual.name) ? ritual.circle : 0), 0));
      }
      return ensureDetermination(syncSurvivor(syncHorrorTrail(updated)));
    }));
  }

  function toggleHorrorRule(rule, enabled) {
    const changes = { horrorRules: { ...sheet.horrorRules, [rule]: enabled } };
    if (enabled && rule === 'experience' && sheet.level == null) changes.level = experienceLevel(sheet);
    patchSheet(changes);
  }

  function openRooms(room, catalog) {
    setRoomsReturn(section);
    setRoomsEntry(room ? { room, catalog } : null);
    setSection('Salas da Ordem');
  }

  async function persistPortrait(image) {
    if (!readOrdemSheets().some(item => item.id === activeId)) await writeOrdemSheets(sheetsRef.current);
    await writeLocalCampaign(`ordem:retrato:${activeId}`, image);
    if (activePortraitId.current === activeId) setStoredPortrait({ id: activeId, image });
  }

  async function changePortrait(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setPortraitBusy(true);
    setPortraitError('');
    try {
      const image = await compressProfileImage(file);
      if (image) await persistPortrait(image);
    } catch {
      setPortraitError('Não foi possível carregar ou salvar o retrato neste navegador.');
    } finally {
      setPortraitBusy(false);
    }
  }

  function selectAgent(id) {
    activePortraitId.current = id;
    setStoredPortrait(null);
    setActiveId(id);
    setRoll(null);
    setDiceBonus(0);
    setTestBonuses({});
    setCombatSkillQuery('');
    setCombatTab('Ataques');
    setTrainedOnly(false);
    setEditSkills(false);
    setSkillEditor(null);
    setSkillQuery('');
    setSection('Visão geral');
    setOverviewSection('Perícias');
    setEditing(false);
    setPortraitError('');
  }

  function rollAttribute(attribute, title, skillBonus = 0) {
    const bonus = skillBonus + (testBonuses[attribute] ?? 0);
    publishRoll({ title, ...rollOrdemTest(sheet.attributes[attribute], diceBonus, bonus) });
  }

  const listMode = sheet.skillView === 'list';
  const skillMap = new Map(skills.map(([id, attribute]) => [id, { id, attribute, name: sheet.skills[id]?.name || id }]));
  for (const [id, skill] of Object.entries(sheet.skills)) {
    if (skill.custom && attributes[skill.attribute]) skillMap.set(id, { ...skill, id });
  }
  const skillIds = [...new Set([...(sheet.skillOrder ?? []), ...skillMap.keys()])].filter(id => skillMap.has(id));
  const skillEntries = skillIds.map(id => skillMap.get(id));

  function moveSkill(id, target) {
    if (id === target || !skillMap.has(id) || !skillMap.has(target)) return;
    const reordered = skillIds.filter(key => key !== id);
    reordered.splice(skillIds.indexOf(target), 0, id);
    update('skillOrder', reordered);
  }

  function saveSkill(change) {
    const creating = skillEditor === 'new';
    const id = creating ? ordemId() : skillEditor;
    const base = creating ? { custom: true, rank: 0, extra: 0 } : sheet.skills[id];
    update('skills', { ...sheet.skills, [id]: { ...base, ...change } });
    setSkillEditor(null);
    setTrainedOnly(false);
    if (inCombat) setCombatSkillQuery(change.name);
    else setSkillQuery('');
  }

  function rollSkill(id, title) {
    const { attribute, name } = skillMap.get(id);
    const { rank = 0, extra = 0 } = sheet.skills[id] || {};
    rollAttribute(attribute, title ?? name, rank + extra);
  }

  function showDamage(entry) {
    const result = rollOrdemDamage(entry.detail);
    publishRoll(result ? { title: `Dano · ${entry.name}`, ...result } : { title: 'Formato de dano inválido', error: 'Use uma expressão como 2d6+3.' });
  }

  function rollRitual(name, version, expression, effect, element) {
    const [formula, multiplier] = expression.split('×');
    const result = rollOrdemDamage(formula);
    if (!result) return;
    const title = [name, version, effect].filter(Boolean).join(' · ');
    publishRoll({ ...result, title, element, multiplier, total: result.total * Number(multiplier || 1) });
  }

  const skillSearch = normalizeOrdem((inCombat ? combatSkillQuery : skillQuery).trim());
  const visibleSkills = skillEntries.filter(({ id, name, attribute }) => (!trainedOnly || sheet.skills[id]?.rank)
    && [name, attribute, attributes[attribute]].some(text => normalizeOrdem(text).includes(skillSearch)));

  const saveNotice = saveError && <p className="os-error" role="alert">O navegador não salvou as alterações. <button type="button" onClick={() => save(sheets)}>Tentar novamente</button></p>;
  const rollNotice = roll && <OrdemRollResult key={roll.id} result={roll} onClose={() => setRoll(null)} />;

  if (visibleSection === 'Salas da Ordem') return <main className="ordem-sheet os-rooms-screen">
    <div className="os-rooms-toolbar">
      <button type="button" onClick={() => setSection(roomsReturn)}>← Voltar à ficha</button>
      {saveNotice}
      {rollNotice}
    </div>
    <OrdemRooms entry={roomsEntry} sheet={sheet} onPatch={patchSheet}
      renderPowers={(onSelectPower, nexMilestone) => <AgathaPowers key={onSelectPower ? 'nex' : 'catalog'} sheet={sheet}
        onSelectPower={onSelectPower} nexMilestone={nexMilestone} onChange={value => update('abilities', value)} />}
      renderRituals={() => <div className="os-ritual-panel"><Rituals catalog known={sheet.rituals}
        onChange={value => update('rituals', value)} rollSkill={rollSkill} onRoll={rollRitual}
        dt={10 + sheet.limitePe + sheet.attributes.PRE + (sheet.ritualDtPeBonus ?? 0)} /></div>} />
  </main>;

  const playerCode = sessionStorage.getItem('darkness:jogador');
  const playerHref = backHref !== '/' ? backHref : playerCode ? `/?jogador=${encodeURIComponent(playerCode)}` : '/';

  return <main className={`ordem-sheet os-character-sheet${embeddedId ? ' os-tabletop-sheet' : ''}`} style={ordemThemeStyle(sheet.theme)}>
    <div className="os-shell">
      <header className="os-dossier-header">
        <span className="os-dossier-emblem"><img src="/ordem-ordo-realitas.png" alt="Ordo Realitas" /></span>
        <div className="os-dossier-identity">
          <p className="os-dossier-label">Dossiê pessoal</p>
          <h1>{title}</h1>
          {[sheet.origem, sheet.classe, sheet.trilha, sheet.afinidade].some(Boolean) &&
            <p>{[sheet.origem, sheet.classe, sheet.trilha, sheet.afinidade].filter(Boolean).join(' · ')}</p>}
          {sheet.jogador?.trim() && <small>Interpretado por {sheet.jogador}</small>}
        </div>
        <div className="os-dossier-tools">
        <nav className="os-dossier-rooms" aria-label="Atalhos para as salas">
          <button type="button" data-room="ivete" style={{ '--os-room-art': 'url("/ordem-salas/ivete.png")' }} onClick={() => openRooms('ivete')}><Icon path={mdiBriefcaseOutline} size={0.95} />Loja da Ivete</button>
          <button type="button" data-room="agatha" style={{ '--os-room-art': 'url("/ordem-salas/agatha-cenario.jpg")' }} onClick={() => openRooms('agatha')}><Icon path={mdiBookOpenOutline} size={0.95} />Sala da Agatha</button>
          <button type="button" data-room="transcendencia" style={{ '--os-room-art': 'url("/ordem-salas/verissimo.png")' }} onClick={() => openRooms('transcendencia')}><Icon path={mdiTriangleOutline} size={0.95} />{sheet.horrorRules?.experience || isSurvivor(sheet) ? 'Sala de Operações' : 'Transcendência'}</button>
        </nav>
        <div className="os-actions os-dossier-controls">
          {!embeddedId && <>
          <a className="os-dossier-link" href={playerHref}><Icon path={mdiArrowLeft} size={0.75} /> {playerHref === '/' ? 'Entrar como jogador' : 'Página do jogador'}</a>
          <OrdemTabletopEntry key={activeId} sheet={sheet} title={title} />
          </>}
          <div className="os-actions os-dossier-agent">
          {!embeddedId && <>
          <select aria-label="Selecionar agente" value={activeId} onChange={event => selectAgent(event.target.value)}>
            {availableSheets.map((item, index) => <option key={item.id} value={item.id}>{item.nome.trim() || `Agente ${index + 1}`}</option>)}
          </select>
          <a className="os-new-agent" href={`/?ordem=1&criar=1${jogadorOrigem ? `&jogadorOrigem=${encodeURIComponent(jogadorOrigem)}` : ''}`}><Icon path={mdiPlus} size={0.7} /> Nova ficha</a>
          </>}
          <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>Modo de edição</button>
          </div>
        </div>
        </div>
      </header>
      {saveNotice}
      {rollNotice}
      <div className="os-grid">
        <aside className="os-sidebar os-field-status" aria-label="Estado do agente">
          <section className="os-panel os-field-resources" aria-label="Recursos">
              <div className="os-resource-stack">
                {Object.entries(sheet.horrorRules?.determination ? { pv: resources.pv, pd: 'Determinação' } : resources).map(([code, name]) => {
                  const condition = criticalResource[code];
                  const manager = sheet.conditionManager;
                  return <Resource key={`${activeId}:${code}`} code={code} name={name} value={sheet.resources[code] ?? initialDetermination(sheet)}
                    onChange={value => update('resources', { ...sheet.resources, [code]: value })}
                    rounds={manager?.rounds?.[condition]}
                    onRoundsChange={count => update('conditionManager', { ...manager, rounds: { ...manager?.rounds, [condition]: count } })} />;
                })}
              </div>
          </section>
          <section className="os-panel os-field-defense">
            <div className="os-defense-panel" role="group" aria-label="Defesa e reações">
            <div className="os-defense">
              <div className="os-defense-shield"><Icon path={mdiShieldOutline} size={2.75} /><output aria-label="Defesa total">{defense}</output></div>
              <div>
                <h2>Defesa</h2>
                <div className="os-defense-formula">
                  <span title={`Agilidade: ${sheet.attributes.AGI}`}>10 + AGI +</span>
                  <NumberField label="Equip." min={-99} value={defenseEquipment} onChange={value => update('defenseEquipment', value)} />
                  <span aria-hidden="true">+</span>
                  <NumberField label="Outros" min={-99} value={sheet.defenseBonus} onChange={value => update('defenseBonus', value)} />
                </div>
              </div>
            </div>
            <div className="os-reactions">
              <div className="os-reaction os-block" title="Redução de dano contra um ataque corpo a corpo. Exige treino em Fortitude.">
                <span>Bloqueio</span><output aria-label="Bloqueio">{block ?? '—'}</output><small>{block === null ? 'Requer Fortitude' : 'RD · Fortitude'}</small>
              </div>
              <div className="os-reaction os-dodge" title="Defesa contra o ataque ao esquivar. Exige treino em Reflexos.">
                <span>Esquiva</span><output aria-label="Esquiva">{dodge ?? '—'}</output><small>{dodge === null ? 'Requer Reflexos' : 'Defesa + Reflexos'}</small>
              </div>
            </div>
            </div>
            <div className="os-combat-facts">
              {editing ? <NumberField label="Deslocamento (m)" value={sheet.displacement} onChange={value => update('displacement', value)} />
                : <span>Deslocamento <strong>{sheet.displacement} m</strong></span>}
            </div>
          </section>
        </aside>
        <section className="os-field-portrait" aria-label="Dados do agente">
          <section className="os-panel os-identity">
            <div className="os-portrait-frame">
              <div className="os-seal" role="group" aria-label="Atributos">
                <OrdemPortraitTheme theme={sheet.theme} />
                <button type="button" className="os-portrait" disabled={portraitBusy} onClick={() => portraitInput.current?.click()} aria-label="Trocar foto de perfil" title="Trocar foto de perfil">
                  <PortraitConditions sheet={sheet}>
                    {portrait ? <AnimatedTokenImage key={portrait} className="os-portrait-image" src={portrait} animation={sheet.profileTokenAnimation} alt={`Retrato de ${title}`} />
                      : <span aria-hidden="true">{sheet.nome.trim().slice(0, 2).toUpperCase() || 'OP'}</span>}
                  </PortraitConditions>
                </button>
                {Object.entries(attributes).map(([key, name]) => (
                  <button key={key} type="button" className="os-attribute-badge" data-attribute={key} aria-label={`Rolar ${name}`} title={name}
                    onClick={() => rollAttribute(key, name)}>
                    <strong>{sheet.attributes[key]}</strong><small>{key}</small>
                  </button>
                ))}
                <div key={activeId} role="group" aria-label="Modificadores de teste" className="os-test-modifiers">
                  <TestModifier code="dice" label="Dados extras" value={diceBonus} onChange={setDiceBonus} />
                  {Object.entries(attributes).map(([key, name]) => (
                    <TestModifier key={key} code={key} label={`Bônus de ${name}`} value={testBonuses[key] ?? 0}
                      onChange={value => setTestBonuses(previous => ({ ...previous, [key]: value }))} />
                  ))}
                </div>
              </div>
            </div>
            <input ref={portraitInput} aria-label="Arquivo do retrato" type="file" accept="image/*" onChange={changePortrait} hidden />
            {portraitBusy && <p role="status">Processando retrato…</p>}
            {portraitError && <p role="alert">{portraitError}</p>}
            <div className="os-identity-meta">
              {isSurvivor(sheet) ? <span>Estágio <strong>{survivorStage(sheet)}</strong></span> :
                sheet.horrorRules?.experience && <span>Nível <strong>{experienceLevel(sheet)}</strong></span>}
              <span>NEX <strong>{sheet.nex}%</strong></span>
              <span>Limite de {sheet.horrorRules?.determination ? 'PD' : 'PE'} <strong>{sheet.limitePe}</strong></span>
            </div>
            <AnimatedDetails className="os-horror-rules" key={activeId}>
              <summary style={{ '--os-horror-art': 'url("/ordem-texturas/medo.jpg")' }}>Sobrevivendo ao Horror</summary>
              <div className="os-horror-options">
                <h2>Regras opcionais</h2>
                <label><span><strong>NEX &amp; Experiência</strong><small>Separa o nível de experiência do NEX.</small></span>
                  <input type="checkbox" role="switch" aria-label="NEX & Experiência" checked={Boolean(sheet.horrorRules?.experience)}
                    onChange={event => toggleHorrorRule('experience', event.target.checked)} /></label>
                <label><span><strong>Jogando sem Sanidade</strong><small>Troca Sanidade e Esforço por Determinação.</small></span>
                  <input type="checkbox" role="switch" aria-label="Jogando sem Sanidade" checked={Boolean(sheet.horrorRules?.determination)}
                    onChange={event => toggleHorrorRule('determination', event.target.checked)} /></label>
              </div>
            </AnimatedDetails>
            <Reveal>{editing && <div className="os-fields">
              {[['nome', 'Nome do agente'], ['jogador', 'Jogador'], ['origem', 'Origem']].map(([key, label]) => <TextField key={key} label={label} value={sheet[key]} onChange={value => update(key, value)} />)}
              <label>Classe<select value={sheet.classe} onChange={event => update('classe', event.target.value)}>
                <option value="">Selecionar</option>
                {[...new Set(['Combatente', 'Especialista', 'Ocultista', 'Sobrevivente', 'Mundano', sheet.classe])].filter(Boolean)
                  .map(value => <option key={value}>{value}</option>)}
              </select></label>
              {!isSurvivor(sheet) && <TrailPicker key={activeId} sheet={sheet} onPatch={patchSheet} editing />}
              <p>Afinidade: {sheet.afinidade || 'Sem afinidade'}{sheet.afinidade && sheet.afinidadeAtiva === false ? ' (conexão estabelecida)' : ''}</p>
              <NumberField label="NEX (%)" max={99} value={sheet.nex} onChange={value => update('nex', value)} />
              {isSurvivor(sheet) && <NumberField label="Estágio" min={1} max={5} value={survivorStage(sheet)} onChange={value => update('survivorStage', value)} />}
              {!isSurvivor(sheet) && sheet.horrorRules?.experience && <NumberField label="Nível" min={1} max={20} value={experienceLevel(sheet)} onChange={value => patchSheet({
                level: value, limitePe: value + Number(sheet.origem === 'Universitário'),
              })} />}
              <NumberField label={sheet.horrorRules?.determination ? 'Limite de PD' : 'Limite de PE'} max={99} value={sheet.limitePe} onChange={value => update('limitePe', value)} />
              {portrait && <label><span>Animar retrato</span><input type="checkbox" checked={sheet.profileTokenAnimation?.enabled !== false}
                onChange={event => update('profileTokenAnimation', { enabled: event.target.checked })} /></label>}
              {portrait && <button type="button" disabled={portraitBusy} onClick={() => {
                setPortraitError('');
                persistPortrait('').catch(() => setPortraitError('Não foi possível remover o retrato.'));
              }}>Remover retrato</button>}
            </div>}</Reveal>
          </section>
          <Reveal>{editing && <section className="os-panel" aria-label="Editar atributos">
            <h2>Editar atributos</h2>
            <div className="os-attributes">
              {Object.entries(attributes).map(([key, name]) => (
                <NumberField key={key} label={name} max={99} value={sheet.attributes[key]} onChange={value => update('attributes', { ...sheet.attributes, [key]: value })} />
              ))}
            </div>
          </section>}</Reveal>
        </section>
        <div className="os-workspace">
          <OrdemWorkspaceSigil theme={sheet.theme} />
          <nav className="os-nav os-main-nav" aria-label="Áreas da ficha">
            {sections.map(([name, icon]) => <button type="button" key={name} aria-pressed={section === name} onClick={() => setSection(name)}><Icon path={icon} size={0.7} />{name}</button>)}
          </nav>
          <div className="os-workbench">
          {isOverview && <nav className="os-nav os-overview-nav" aria-label="Subabas da visão geral">
            {overviewSections.map(([name, icon]) => (
              <button type="button" key={name} aria-pressed={overviewSection === name} onClick={() => setOverviewSection(name)}>
                <Icon path={icon} size={0.7} />{name}
              </button>
            ))}
          </nav>}
            {(visibleSection === 'Perícias' || (inCombat && combatTab === 'Ataques' && skillSearch)) && <section className="os-panel os-pericias" aria-label="Perícias">
              <div className="os-work-heading">
                <div className="os-skill-title"><h2>Perícias</h2><p>{Object.values(sheet.skills).filter(skill => skill.rank).length} treinadas</p></div>
                <div className="os-actions">
                  <div className="os-skill-view" role="group" aria-label="Visualização de perícias">
                    <button type="button" aria-label="Grade" title="Grade" aria-pressed={!listMode} onClick={() => update('skillView', 'grid')}><Icon path={mdiViewGridOutline} size={.8} /></button>
                    <button type="button" aria-label="Lista" title="Lista" aria-pressed={listMode} onClick={() => update('skillView', 'list')}><Icon path={mdiFormatListBulleted} size={.85} /></button>
                  </div>
                <button type="button" aria-pressed={editSkills} onClick={() => { setSkillEditor(null); setEditSkills(!editSkills); }}>
                  {editSkills ? 'Concluir edição' : 'Editar perícias'}
                </button>
                </div>
              </div>
              <div className="os-skill-filter">
                {!inCombat && <input type="search" aria-label="Buscar perícia" placeholder="Buscar perícia ou atributo"
                  value={skillQuery} onChange={event => setSkillQuery(event.target.value)} />}
                <div className="os-nav" aria-label="Filtrar perícias">
                  <button type="button" aria-pressed={!trainedOnly} onClick={() => setTrainedOnly(false)}>Todas</button>
                  <button type="button" aria-pressed={trainedOnly} onClick={() => setTrainedOnly(true)}>Só treinadas</button>
                </div>
              </div>
              {listMode && <div className="os-list-labels" aria-hidden="true"><span>Perícia</span><span>Total</span></div>}
              <div className="os-skills" data-list={listMode} role="region" aria-label="Lista de perícias" data-editing={editSkills}>
                {visibleSkills.map(({ id, name, attribute }, index) => {
                  const { rank = 0, extra = 0 } = sheet.skills[id] || {};
                  const { count, lowest } = ordemTestPool(sheet.attributes[attribute], diceBonus);
                  const updateSkill = change => update('skills', { ...sheet.skills, [id]: { ...sheet.skills[id], rank, extra, ...change } });
                  return <div className="os-skill" key={id} data-trained={rank > 0}
                    onDragOver={event => { if (event.dataTransfer.types.includes('application/x-ordem-skill')) event.preventDefault(); }}
                    onDrop={event => { event.preventDefault(); moveSkill(event.dataTransfer.getData('application/x-ordem-skill'), id); }}>
                    {listMode && <button type="button" className="os-skill-grip" draggable aria-label={`Mover ${name}`}
                      title="Arraste ou use as setas para cima e para baixo"
                      onDragStart={event => event.dataTransfer.setData('application/x-ordem-skill', id)}
                      onKeyDown={event => {
                        if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
                        event.preventDefault();
                        moveSkill(id, visibleSkills[index + (event.key === 'ArrowUp' ? -1 : 1)]?.id);
                      }}><Icon path={mdiDragVertical} size={.86} /></button>}
                    <button type="button" aria-label={`Rolar ${name}`} title={`${count}d20${lowest ? ' (menor)' : ''}`} onClick={() => rollSkill(id)}>{!listMode && <Icon path={mdiDiceD20Outline} size={0.72} />}<strong>{name}</strong></button>
                    <output aria-label={`Bônus total de ${name}`}>{signed(rank + extra + (testBonuses[attribute] ?? 0))}</output>
                    {(!listMode || editSkills) && <span title={attributes[attribute]}>{attribute}</span>}
                    <Reveal>{editSkills && <div className="os-skill-edit">
                    <button type="button" aria-label={`Renomear ${name}`} title="Renomear perícia" onClick={() => setSkillEditor(id)}><Icon path={mdiPencilOutline} size={.72} />Renomear</button>
                    <label><span>Treino</span><select aria-label={`Treinamento em ${name}`} title={grades[rank / 5]} value={rank} onChange={event => updateSkill({ rank: Number(event.target.value) })}>
                      {grades.map((grade, index) => <option key={grade} value={index * 5} aria-label={`${grade} · +${index * 5}`}>{index * 5}</option>)}
                    </select></label>
                    <NumberField label={`Extra em ${name}`} caption="Extra" value={extra} min={-99} max={99} onChange={value => updateSkill({ extra: value })} /></div>}</Reveal>
                    <Reveal>{skillEditor === id && <div className="os-skill-editor"><SkillForm skill={skillMap.get(id)} entries={skillEntries} onSave={saveSkill} onCancel={() => setSkillEditor(null)} /></div>}</Reveal>
                  </div>;
                })}
                {!visibleSkills.length && <p className="os-muted">Nenhuma perícia corresponde aos filtros.</p>}
              </div>
              <Reveal>{skillEditor === 'new' && <div><SkillForm entries={skillEntries} onSave={saveSkill} onCancel={() => setSkillEditor(null)} /></div>}</Reveal>
              {skillEditor !== 'new' && <button type="button" className="os-skill-add" onClick={() => setSkillEditor('new')}><Icon path={mdiPlus} size={.8} />Adicionar perícia</button>}
            </section>}
          <div className="os-overview-pane">
          {visibleSection !== 'Perícias' && <section className={`os-panel os-content${visibleSection === 'Rituais' ? ' os-ritual-panel' : ''}`} aria-label={visibleSection === 'Rituais' ? 'Rituais do agente' : visibleSection}>
            {visibleSection === 'Personalização' && <OrdemThemes theme={sheet.theme} onChange={value => update('theme', value)} />}
            {visibleSection === 'Combate' && <>
              <div className="os-work-heading"><h2>Combate</h2><button type="button" onClick={() => rollSkill('Iniciativa')}><Icon path={mdiDiceD20Outline} size={0.75} />Rolar iniciativa</button></div>
              <nav className="os-combat-tabs" aria-label="Subabas de combate">
                {['Ataques', 'Condições', 'Contadores'].map(tab => <button type="button" key={tab}
                  aria-pressed={combatTab === tab} onClick={() => setCombatTab(tab)}>{tab}</button>)}
              </nav>
              <div hidden={combatTab !== 'Ataques'}>
              <label className="os-combat-search"><input type="search" aria-label="Buscar perícia" placeholder="Buscar perícia ou atributo" value={combatSkillQuery} onChange={event => setCombatSkillQuery(event.target.value)} /></label>
              <Attacks key={activeId} inventory={sheet.inventory} entries={sheet.attacks} onChange={value => update('attacks', value)} rollSkill={rollSkill} showDamage={showDamage} />
              </div>
              {combatTab === 'Condições' && <Conditions key={activeId} automatic={automaticConditions(sheet)} manager={sheet.conditionManager} notes={sheet.conditions}
                onChange={value => update('conditionManager', value)} onNotesChange={value => update('conditions', value)} />}
              {combatTab === 'Contadores' && <OrdemCounters key={activeId} counters={sheet.counters}
                onChange={value => update('counters', value)} />}
            </>}
            {visibleSection === 'Rituais' && <Rituals key={activeId} known={sheet.rituals} onChange={value => update('rituals', value)} onOpenCatalog={() => openRooms('agatha', 'Rituais')} rollSkill={rollSkill} onRoll={rollRitual} dt={10 + sheet.limitePe + sheet.attributes.PRE + (sheet.ritualDtPeBonus ?? 0)} />}
            {visibleSection === 'Inventário' && <OrdemInventory key={activeId} sheet={sheet}
              onChange={value => update('inventory', value)} onPrestige={value => update('inventoryPrestige', value)}
              onOpenCatalog={() => openRooms('ivete')} />}
            {visibleSection === 'Anotações' && <>
              <h2>Anotações</h2>
              <div className="os-notes">
                <label>Pistas e histórico<textarea rows={5} value={sheet.notes} onChange={event => update('notes', event.target.value)} /></label>
              </div>
            </>}
            {visibleSection === 'Habilidades' && <Powers key={activeId} sheet={sheet} onChange={value => update('abilities', value)} onOpenCatalog={() => openRooms()} />}
          </section>}
          </div>
          </div>
        </div>
      </div>
      <footer className="os-footer"><Icon path={mdiBookOpenOutline} size={0.75} /> Ordem Paranormal RPG · Livro de regras v1.3</footer>
    </div>
  </main>;
}
