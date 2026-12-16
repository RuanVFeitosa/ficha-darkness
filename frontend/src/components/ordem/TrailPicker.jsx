import CollectionBanners from './CollectionBanners';
import React, { useRef, useState } from 'react';
import Icon from '@mdi/react';
import { mdiBookOpenOutline, mdiCheck, mdiClose, mdiLockOutline, mdiPlus } from '@mdi/js';
import { normalizeOrdem } from '../../services/ordemSheet';
import { baseTrails, chooseTrail, horrorTrails, trailLevels } from '../../services/ordemTrails';
import { AnimatedDetails } from './Disclosure';
import '../../styles/OrdemTrails.css';

const storageKey = 'ordem:homebrew:trilhas:v1';
function readLibrary() {
  const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(data)) throw new Error();
  return data;
}

export default function TrailPicker({ sheet, onPatch, editing = false }) {
  const dialog = useRef(null);
  const [library, setLibrary] = useState([]);
  const [filter, setFilter] = useState('Todas');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const classe = sheet.classe;
  const trails = [
    ...baseTrails(classe),
    ...(horrorTrails[classe] ?? []).map(name => ({ name, classe, source: 'Sobrevivendo ao Horror' })),
    ...library.filter(item => item.classe === classe),
  ];
  const visible = trails.filter(item => (filter === 'Todas' || filter === item.source)
    && normalizeOrdem(item.name).includes(normalizeOrdem(query.trim())));

  function open() {
    setError('');
    setDraft(null);
    setQuery('');
    setFilter('Todas');
    try {
      setLibrary(readLibrary());
    } catch {
      setError('Não foi possível carregar as trilhas locais.');
    }
    dialog.current.showModal();
  }

  function select(trail) {
    onPatch(chooseTrail(sheet, trail));
    dialog.current.close();
  }

  function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = form.get('name').trim();
    if (!name) return setError('Informe o nome da trilha.');
    if (trails.some(item => normalizeOrdem(item.name) === normalizeOrdem(name))) {
      return setError('Essa classe já tem uma trilha com esse nome.');
    }
    const powers = [];
    for (const nex of trailLevels) {
      const title = form.get('power' + nex).trim();
      const detail = form.get('detail' + nex).trim();
      if (detail && !title) return setError('Informe o nome da habilidade de NEX ' + nex + '%.');
      if (!title) continue;
      if (powers.some(power => normalizeOrdem(power.name) === normalizeOrdem(title))) {
        return setError('Use nomes diferentes para as habilidades.');
      }
      powers.push({ name: title, detail, nex, source: draft.source, category: classe, group: name, tag: 'Classe',
        catalogId: [draft.source, classe, name, nex].join(':') });
    }
    const trail = { name, classe, source: draft.source, powers };
    if (draft.source === 'Homebrew') {
      try {
        const current = readLibrary();
        if (current.some(item => item.classe === classe && normalizeOrdem(item.name) === normalizeOrdem(name))) {
          return setError('Já existe uma trilha com esse nome.');
        }
        localStorage.setItem(storageKey, JSON.stringify([...current, trail]));
      } catch {
        return setError('Não foi possível salvar a trilha neste navegador.');
      }
    }
    select(trail);
  }

  return <div className="os-trail-field">
    <span>Trilha de classe</span>
    <button type="button" disabled={!classe || (!editing && Boolean(sheet.trilha))} onClick={open}>
      <Icon path={mdiBookOpenOutline} size={.8} />{sheet.trilha || 'Escolher trilha'}
    </button>
    <dialog ref={dialog} className="os-trails" aria-label="Escolher trilha">
      <header>
        <h2>{draft ? 'Nova trilha Homebrew' : 'Escolher trilha'}</h2>
        <button type="button" aria-label="Fechar trilhas" onClick={() => dialog.current.close()}><Icon path={mdiClose} size={.85} /></button>
      </header>
      <div className="os-trail-class"><Icon path={mdiLockOutline} size={.72} />Classe · {classe}</div>
      {draft ? <form onSubmit={save}>
        <label>Nome da trilha<input name="name" required maxLength={80} /></label>
        <p>Esta trilha ficará disponível para agentes da mesma classe neste navegador.</p>
        <AnimatedDetails>
          <summary>Habilidades por marco (opcional)</summary>
          {trailLevels.map(nex => {
            const label = sheet.horrorRules?.experience ? 'Nível ' + (nex === 99 ? 20 : nex / 5) : 'NEX ' + nex + '%';
            return <fieldset key={nex}><legend>{label}</legend>
              <input aria-label={'Habilidade de ' + label} name={'power' + nex} placeholder="Nome da habilidade" maxLength={100} />
              <textarea aria-label={'Descrição de ' + label} name={'detail' + nex} placeholder="Descrição" rows={3} />
            </fieldset>;
          })}
        </AnimatedDetails>
        <footer>
          <button type="button" onClick={() => { setDraft(null); setError(''); }}>Voltar</button>
          <button type="submit">Salvar e escolher</button>
        </footer>
      </form> : <>
        <CollectionBanners label="Coleções de trilhas" value={filter} onChange={setFilter} />
        <input type="search" aria-label="Buscar trilha" placeholder="Buscar trilha pelo nome" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="os-trail-results">
          {visible.map(trail => <button type="button" key={trail.name} aria-label={trail.name}
            aria-pressed={trail.name === sheet.trilha} onClick={() => select(trail)}>
            <strong>{trail.name}{trail.name === sheet.trilha && <Icon path={mdiCheck} size={.8} />}</strong>
            <span><small>{trail.source}</small><small>{classe}</small></span>
          </button>)}
          {!visible.length && <p>{filter === 'Homebrew' && !query ? 'Nenhuma trilha Homebrew para esta classe.' : 'Nenhuma trilha encontrada.'}</p>}
        </div>
        {sheet.trilha && <p>Trocar ou retirar a trilha mantém as habilidades já adquiridas.</p>}
        <footer>
          {sheet.trilha && <button type="button" onClick={() => select(null)}>Retirar trilha</button>}
          <button type="button" onClick={() => { setError(''); setDraft({ source: 'Homebrew' }); }}><Icon path={mdiPlus} size={.8} />Criar trilha Homebrew</button>
        </footer>
      </>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  </div>;
}
