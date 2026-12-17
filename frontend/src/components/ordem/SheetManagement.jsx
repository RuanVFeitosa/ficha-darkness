import CollectionBanners from './CollectionBanners';
import Icon from '@mdi/react';
import { mdiBookOpenOutline, mdiCertificateOutline, mdiClose, mdiCreation, mdiFingerprint,
  mdiMagnify, mdiPlus, mdiShieldOutline, mdiStar, mdiStarOutline, mdiTagOutline } from '@mdi/js';
import { AnimatedDetails, Reveal } from './Disclosure';
import React, { useState } from 'react';
import { classes, origins, paranormalPowers } from '../../services/ordemCreation';
import { normalizeOrdem, ordemId } from '../../services/ordemSheet';
import { powerCatalog, powerCategories } from '../../services/ordemPowerCatalog';
import ElementSymbol from './ElementSymbol';
import ParanormalFilters from './ParanormalFilters';
import book from '../../data/ordemRulebook.json';

const tags = ['Origem', 'Classe', 'Paranormal', 'Proficiência', 'Geral', 'Personalizado'];
const conditions = [
  'Abalado', 'Agarrado', 'Alquebrado', 'Apavorado', 'Asfixiado', 'Atordoado', 'Caído', 'Cego', 'Confuso',
  'Debilitado', 'Desprevenido', 'Doente', 'Em Chamas', 'Enjoado', 'Enlouquecendo', 'Enredado', 'Envenenado',
  'Esmorecido', 'Exausto', 'Fascinado', 'Fatigado', 'Fraco', 'Frustrado', 'Imóvel', 'Inconsciente', 'Indefeso',
  'Lento', 'Machucado', 'Morrendo', 'Ofuscado', 'Paralisado', 'Pasmo', 'Perturbado', 'Petrificado',
  'Sangrando', 'Surdo', 'Surpreendido', 'Vulnerável',
];

const appendix = book.pages.filter(page => [310, 311].includes(page.printedPage))
  .map(page => page.content).join('\n').split('\nA menos que especificado')[0];
const effects = new Map(conditions.map((name, index) => {
  const text = appendix.split(`\n${name}. `)[1]?.split(`\n${conditions[index + 1]}. `)[0];
  return [name, text?.replace(/-\n/g, '').replace(/\s+/g, ' ').trim()];
}));

function powerTag(power, sheet) {
  if (typeof power.tag === 'string' && power.tag.trim()) return power.tag.trim();
  if (origins[sheet.origem]?.[1] === power.name) return 'Origem';
  if (power.name === 'Perícias de Perito' || classes[sheet.classe]?.abilities.some(([name]) => name === power.name)) return 'Classe';
  if (Object.hasOwn(paranormalPowers, power.name)) return 'Paranormal';
  return power.name === 'Proficiências' ? 'Proficiência' : 'Personalizado';
}

function abilitySource(power) {
  if (power.source) return power.source;
  if (power.catalogId?.startsWith('Homebrew:')) return 'Homebrew';
  if (power.catalogId?.startsWith('Sobrevivendo ao Horror:')) return 'Sobrevivendo ao Horror';
  const match = powerCatalog.find(entry => power.catalogId ? entry.catalogId === power.catalogId : entry.name === power.name);
  if (match) return match.source || 'Livro Base';
  return ['Proficiências', 'Perícias de Perito'].includes(power.name) ? 'Livro Base' : 'Homebrew';
}

function TagOptions({ options = tags }) {
  return options.map(tag => <option key={tag}>{tag}</option>);
}

function powerElement(power) {
  const catalogEntry = powerCatalog.find(entry => entry.tag === 'Paranormal'
    && (power.catalogId ? power.catalogId === entry.catalogId : power.name === entry.name));
  if (!catalogEntry) return undefined;
  return catalogEntry.group === 'Gerais' ? power.detail?.match(/Elemento:\s*(\p{L}+)/u)?.[1] : catalogEntry.group;
}

const agathaCategories = ['Poderes paranormais', 'Origens', 'Poderes gerais', 'Sobrevivente', 'Poderes de classe'];

export function PowerLibrary({ sheet, onChange, onSelectPower, nexMilestone, categories = powerCategories }) {
  const [source, setSource] = useState('Todas');
  const initialCategory = categories.includes(sheet.classe) ? sheet.classe : categories[0];
  const [category, setCategory] = useState(initialCategory);
  const [group, setGroup] = useState('');
  const [query, setQuery] = useState('');
  const categoryEntries = powerCatalog.filter(entry => (category === 'Poderes de classe' ? entry.nex === 15 : entry.category === category)
    && (source === 'Todas' || (entry.source || 'Livro Base') === source));
  const groups = [...new Set(categoryEntries.map(entry => entry.group))];
  const search = normalizeOrdem(query.trim());
  const visible = categoryEntries.filter(entry => (!group || group === entry.group)
    && normalizeOrdem(`${entry.name} ${entry.group}`).includes(search)
    && !sheet.abilities.some(power => power.catalogId === entry.catalogId
      || (!power.catalogId && power.name === entry.name && powerTag(power, sheet) === entry.tag)));

  return <div className="os-power-library">
    <CollectionBanners label="Coleções de poderes" value={source} onChange={value => { setSource(value); setGroup(''); }} />
    <nav className="os-nav" aria-label="Categorias do catálogo">
      {categories.map(name => <button type="button" key={name} aria-pressed={category === name} onClick={() => {
        setCategory(name);
        setGroup('');
      }}>{name}</button>)}
    </nav>
    <div className={category === 'Poderes paranormais' ? 'os-paranormal-toolbar' : 'os-power-filters'}>
      <label>Buscar no catálogo<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {category === 'Poderes paranormais' ? <ParanormalFilters options={groups} element={group} onElementChange={setGroup} />
        : <label>{category === 'Origens' ? 'Origem' : 'Grupo'}<select value={group} onChange={event => setGroup(event.target.value)}>
        <option value="">Todos</option>{groups.map(name => <option key={name}>{name}</option>)}
      </select></label>}
    </div>
    {!visible.length && <p className="os-muted">Nenhuma habilidade encontrada.</p>}
    {groups.map(name => {
      const entries = visible.filter(entry => entry.group === name)
        .sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'));
      if (!entries.length) return null;
      return <section key={name} className="os-power-group">
        <header><h4>{name}</h4><span aria-hidden="true">{entries.length}</span></header>
        <div className="os-owned-powers">
          {entries.map(entry => <AnimatedDetails key={entry.catalogId} className="os-owned-power">
            <summary><ElementSymbol element={powerElement(entry)} /><strong>{entry.name}</strong>
              {nexMilestone != null && <small className="os-power-nex">NEX {nexMilestone}%</small>}
            </summary>
            <div className="os-owned-power-detail">
              {entry.nex && <small>NEX {entry.nex}%</small>}
              <p>{entry.detail}</p>
              <div className="os-actions">
                {onSelectPower
                  ? <button type="button" onClick={() => onSelectPower(entry)} aria-label={`Escolher ${entry.name}`}>Escolher para o ritual</button>
                  : <button type="button" aria-label={`Adicionar ${entry.name}`}
                    onClick={() => onChange([...sheet.abilities, { ...entry, id: ordemId() }])}>+ Adicionar</button>}
              </div>
            </div>
          </AnimatedDetails>)}
        </div>
      </section>;
    })}
  </div>;
}

export function AgathaPowers(props) {
  return <PowerLibrary {...props} categories={props.onSelectPower ? ['Poderes paranormais'] : agathaCategories} />;
}

const groupIcons = new Map([
  ['Origem', mdiFingerprint], ['Classe', mdiShieldOutline], ['Paranormal', mdiCreation],
  ['Proficiência', mdiCertificateOutline],
]);

function PowerRow({ power, open, onToggle, onUpdate }) {
  const element = powerElement(power);
  const favorite = Boolean(power.favorite);
  return <div className="os-ability" data-open={open}>
    <div className="os-ability-heading">
      <button type="button" className="os-ability-toggle" aria-label={power.name} aria-expanded={open}
        onClick={onToggle}>
        {element && <ElementSymbol element={element} />}
        <strong>{power.name}</strong>
      </button>
      <button type="button" className="os-ability-star" aria-pressed={favorite}
        aria-label={`Favoritar ${power.name}`} title={favorite ? 'Retirar dos favoritos' : 'Favoritar'}
        onClick={() => onUpdate({ favorite: !favorite })}>
        <Icon path={favorite ? mdiStar : mdiStarOutline} size={.8} aria-hidden="true" />
      </button>
    </div>
  </div>;
}

function PowerPreview({ power, group, onClose, onUpdate, onRemove }) {
  const [confirming, setConfirming] = useState(false);
  return <>
      <header>
        <div><small>{group}</small><h3>{power.name}</h3></div>
        <button type="button" aria-label="Fechar detalhes" onClick={onClose}><Icon path={mdiClose} size={.8} /></button>
      </header>
      <p>{power.detail || 'Sem descrição.'}</p>
      <AnimatedDetails className="os-ability-management">
        <summary>Gerenciar habilidade</summary>
        <form className="os-power-retag" onSubmit={event => {
          event.preventDefault();
          onUpdate({ tag: new FormData(event.currentTarget).get('tag') });
        }}>
          <label>Tag<input name="tag" aria-label={`Tag de ${power.name}`} list="os-power-tag-options"
            maxLength={60} defaultValue={group} /></label>
          <button type="submit">Salvar tag</button>
          {!confirming && <button type="button" aria-label={`Remover ${power.name}`} onClick={() => setConfirming(true)}>Remover</button>}
        </form>
        {confirming && <div className="os-actions">
          <span>Remover da ficha?</span>
          <button type="button" onClick={() => setConfirming(false)}>Cancelar</button>
          <button type="button" onClick={onRemove}>Confirmar remoção</button>
        </div>}
      </AnimatedDetails>
  </>;
}

export function Powers({ sheet, onChange, onOpenCatalog }) {
  const [source, setSource] = useState('Todas');
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const availableTags = [...tags];
  const resolveTag = value => {
    const name = value.trim() || 'Personalizado';
    return availableTags.find(option => normalizeOrdem(option) === normalizeOrdem(name)) ?? name;
  };
  const groups = new Map(tags.map(name => [name, []]));
  const collection = source === 'Todas' ? sheet.abilities : sheet.abilities.filter(power => abilitySource(power) === source);
  for (const power of sheet.abilities) {
    const group = resolveTag(powerTag(power, sheet));
    if (!groups.has(group)) {
      availableTags.push(group);
      groups.set(group, []);
    }
    if (source === 'Todas' || collection.includes(power)) groups.get(group).push(power);
  }
  const query = normalizeOrdem(search.trim());
  const visibleGroups = [...groups].filter(([group]) => !filter || filter === group)
    .map(([group, powers]) => [group, powers.filter(power => (!favoritesOnly || power.favorite)
      && normalizeOrdem([power.name, power.detail, group].join(' ')).includes(query))])
    .filter(([, powers]) => powers.length);
  const selected = visibleGroups.flatMap(([, powers]) => powers).find(power => power.id === selectedId);

  function clearFilters() {
    setFilter('');
    setSearch('');
    setFavoritesOnly(false);
    setSource('Todas');
  }

  function addPower(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get('name').trim();
    if (!name) return;
    onChange([...sheet.abilities, { id: ordemId(), source: 'Homebrew', name, detail: data.get('detail').trim(), tag: resolveTag(data.get('tag')) }]);
    clearFilters();
    setCreating(false);
  }

  function updatePower(power, change) {
    if (change.tag != null) {
      change = { tag: resolveTag(change.tag) };
      if (filter) setFilter(change.tag);
      setSearch('');
    }
    onChange(sheet.abilities.map(item => item.id === power.id ? { ...item, ...change } : item));
  }

  return <section className="os-power-column" aria-label="Habilidades adquiridas">
    <div className="os-work-heading">
      <h2>Poderes e habilidades</h2>
      <div className="os-actions">
        <button type="button" onClick={onOpenCatalog}><Icon path={mdiBookOpenOutline} size={.75} />Consultar catálogo</button>
        <button type="button" aria-expanded={creating} onClick={() => setCreating(!creating)}>
          <Icon path={mdiPlus} size={.8} />Novo poder
        </button>
      </div>
    </div>
    <Reveal>{creating && <form className="os-custom-power-form" onSubmit={addPower}>
      <label>Poder<input name="name" maxLength={100} required pattern=".*\S.*" /></label>
      <label>Tag<input name="tag" list="os-power-tag-options" maxLength={60} defaultValue="Personalizado" /></label>
      <label className="os-custom-power-description">Descrição<textarea name="detail" rows={5} /></label>
      <div className="os-actions os-custom-power-description">
        <button type="submit">Adicionar poder</button>
        <button type="button" onClick={() => setCreating(false)}>Cancelar</button>
      </div>
    </form>}</Reveal>
    <datalist id="os-power-tag-options"><TagOptions options={availableTags} /></datalist>
    <CollectionBanners label="Coleções de habilidades" value={source} onChange={value => { setSource(value); setFilter(''); }} />
    <div className="os-ability-search">
      <label>
        <Icon path={mdiMagnify} size={.85} aria-hidden="true" />
        <input type="search" aria-label="Buscar poderes" placeholder="Buscar por nome, descrição ou tag" value={search}
          onChange={event => setSearch(event.target.value)} />
      </label>
      <button type="button" aria-pressed={favoritesOnly} aria-label="Favoritos" title="Mostrar apenas favoritos"
        onClick={() => setFavoritesOnly(!favoritesOnly)}>
        <Icon path={favoritesOnly ? mdiStar : mdiStarOutline} size={.8} /><span>Favoritos</span>
      </button>
    </div>
    <div className="os-tag-list" role="group" aria-label="Filtrar por tag">
      {[['', collection], ...groups].map(([group, items]) => (!group || items.length > 0) &&
        <button type="button" key={group} aria-pressed={filter === group} onClick={() => setFilter(group)}>
          {group || 'Todas'} <span aria-hidden="true">{items.length}</span>
        </button>)}
    </div>
    {!!visibleGroups.length && <div className="os-ability-browser">
    <div className="os-ability-list">
    {visibleGroups.map(([group, entries]) => (
      <section key={group} className="os-ability-group">
        <header>
          <Icon path={groupIcons.get(group) ?? mdiTagOutline} size={.8} aria-hidden="true" />
          <h3>{group}</h3><span>{entries.length}</span>
        </header>
        {entries.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(power =>
          <PowerRow key={power.id} power={power} open={selected === power}
            onToggle={() => setSelectedId(selected === power ? null : power.id)}
            onUpdate={change => updatePower(power, change)} />)}
      </section>
    ))}
    </div>
      <Reveal>{selected && <article className="os-ability-reading" aria-label={`Detalhes de ${selected.name}`}>
        <PowerPreview key={selected.id} power={selected} group={resolveTag(powerTag(selected, sheet))}
          onClose={() => setSelectedId(null)} onUpdate={change => updatePower(selected, change)}
          onRemove={() => {
            setSelectedId(null);
            if (filter && groups.get(filter)?.length === 1) setFilter('');
            onChange(sheet.abilities.filter(item => item.id !== selected.id));
          }} />
      </article>}</Reveal>
    </div>}
    {!visibleGroups.length && <div className="os-ability-empty">
      <p>{!sheet.abilities.length ? 'Consulte o catálogo ou crie seu primeiro poder.'
        : favoritesOnly && !sheet.abilities.some(power => power.favorite) ? 'Use a estrela ao lado de um poder para adicioná-lo aos favoritos.'
          : 'Nenhuma habilidade corresponde aos filtros.'}</p>
      {(query || filter || favoritesOnly || source !== 'Todas') && <button type="button" onClick={clearFilters}>Limpar filtros</button>}
    </div>}
  </section>;
}

export function Conditions({ manager, automatic = [], notes, onChange, onNotesChange }) {
  const [search, setSearch] = useState('');
  const { active = [], rounds = {}, durations = {} } = manager ?? {};
  const current = [...new Set([...automatic, ...active])];
  const query = normalizeOrdem(search.trim());
  const allConditions = [...new Set([...conditions, ...active])];
  const choices = allConditions.filter(name => normalizeOrdem(name).includes(query));
  const timed = active.filter(name => durations[name] > 0 && !automatic.includes(name));

  function toggle(name) {
    const next = { ...durations };
    delete next[name];
    onChange({ ...manager, durations: next, rounds,
      active: active.includes(name) ? active.filter(item => item !== name) : [...active, name] });
  }

  function advance() {
    const next = { ...durations };
    for (const name of timed) {
      if (--next[name] <= 0) delete next[name];
    }
    onChange({ ...manager, durations: next, active: active.filter(name => !timed.includes(name) || next[name]) });
  }

  return <section className="os-panel os-condition-manager" aria-label="Gerenciador de condições">
    <div className="os-condition-picker">
      <h3>Condições</h3>
      <input type="search" aria-label="Buscar condições" placeholder="Buscar condição" value={search}
        onChange={event => setSearch(event.target.value)} />
      <div className="os-condition-choices" role="group" aria-label="Condições">
        {choices.map(name => <button key={name} type="button" aria-pressed={current.includes(name)}
          disabled={automatic.includes(name) && !active.includes(name)}
          title={effects.get(name)} onClick={() => toggle(name)}>{name}</button>)}
        {!choices.length && <p className="os-muted">Nenhuma condição encontrada.</p>}
      </div>
    </div>
    <div className="os-condition-status">
      <h3 aria-live="polite">Ativas ({current.length})</h3>
      {!current.length && <p className="os-muted">Selecione uma condição para ver o efeito e acompanhar a duração.</p>}
      {timed.length > 0 && <button type="button" onClick={advance}>Avançar rodada</button>}
      <div className="os-active-conditions">
        {allConditions.map(name => <Reveal key={name}>
          {current.includes(name) && <article aria-label={name}>
            <AnimatedDetails open>
              <summary><h4>{name}</h4></summary>
              {automatic.includes(name) && <small>{name === 'Morrendo' ? 'PV' : 'SAN'} em zero · automática · {rounds[name] ?? 0}/3 turnos</small>}
              <p>{effects.get(name) || 'Consulte as notas de condições.'}</p>
              {active.includes(name) && <div className="os-condition-controls">
                {!automatic.includes(name) && <label>Rodadas
                  <input type="number" min="1" max="999" placeholder="∞" aria-label={`Rodadas de ${name}`}
                    value={durations[name] ?? ''} onChange={event => {
                      const next = { ...durations };
                      const count = Math.trunc(event.target.valueAsNumber);
                      if (count > 0) next[name] = Math.min(999, count);
                      else delete next[name];
                      onChange({ ...manager, durations: next });
                    }} />
                </label>}
                <button type="button" aria-label={`Remover marcação de ${name}`} onClick={() => toggle(name)}>
                  {automatic.includes(name) ? 'Desmarcar manual' : 'Remover'}
                </button>
              </div>}
            </AnimatedDetails>
          </article>}
        </Reveal>)}
      </div>
    {Object.values(rounds).some(Boolean) && <button type="button"
      onClick={() => onChange({ ...manager, rounds: {} })}>Zerar para nova cena</button>}
    <label>Notas de condições<textarea rows={2} value={notes ?? ''} onChange={event => onNotesChange(event.target.value)} /></label>
    </div>
  </section>;
}
