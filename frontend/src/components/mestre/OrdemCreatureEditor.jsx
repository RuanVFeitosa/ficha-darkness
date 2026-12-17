import React, { useEffect, useRef, useState } from 'react';
import { attributes, creatureFromDraft } from '../../services/ordemCustomCreatures';
import '../../styles/OrdemCreatureEditor.css';

const initial = {
  element: 'Sangue', type: 'Criatura', size: 'Médio',
  attacks: [], actions: [], extras: [],
};
const types = ['Padrão', 'Movimento', 'Livre', 'Reação', 'Completa', 'Especial', 'Passiva'];
const sizes = ['Minúsculo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Colossal'];

function Entries({ items, kind, label, onChange }) {
  const attack = kind === 'attacks';
  const extra = kind === 'extras';
  function field(index, key, title, props = {}) {
    const Control = props.rows ? 'textarea' : props.options ? 'select' : 'input';
    const { options, ...rest } = props;
    return <label className={props.rows ? 'oce-wide' : undefined}>{title}
      <Control {...rest} value={items[index][key] || ''} onChange={event => {
        const value = event.target.value;
        onChange(items.map((item, i) => i === index ? { ...item, [key]: value } : item));
      }}>{options?.map(option => <option key={option}>{option}</option>)}</Control>
    </label>;
  }
  return <>
    {items.map((item, i) => <fieldset className="oce-entry" key={i}>
      <legend>{label} {i + 1}</legend>
      {field(i, 'name', 'Nome', { required: true, pattern: '.*\\S.*' })}
      {!extra && field(i, 'type', 'Tipo de ação', { options: types })}
      {attack && <>
        {field(i, 'range', 'Alcance e quantidade', { placeholder: 'Corpo a corpo ×2' })}
        {field(i, 'test', 'Teste', { placeholder: '3d20+10' })}
        {field(i, 'damage', 'Dano', { placeholder: '2d6+5 Sangue' })}
      </>}
      {field(i, 'text', extra ? 'Valor' : 'Descrição e efeitos', { rows: 3 })}
      <button type="button" onClick={() => onChange(items.filter((_, n) => i !== n))}>Remover {label.toLowerCase()}</button>
    </fieldset>)}
    <button type="button" onClick={() => onChange([...items, { name: '', type: extra ? '' : 'Padrão', text: '' }])}>
      + Adicionar {label.toLowerCase()}
    </button>
  </>;
}

export default function OrdemCreatureEditor({ existing, elements, readArtwork, accept, onClose, onSave, children }) {
  const [draft, setDraft] = useState(existing || initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    if (node.showModal) node.showModal();
    else node.open = true;
    return () => node.close?.();
  }, []);
  const change = (key, value) => setDraft(old => ({ ...old, [key]: value }));
  function field(key, label, props = {}) {
    const { options, ...rest } = props;
    const Control = props.rows ? 'textarea' : options ? 'select' : 'input';
    return <label key={key} className={props.rows ? 'oce-wide' : undefined}>{label}
      <Control {...rest} value={draft[key] || ''} onChange={event => change(key, event.target.value)}>
        {options?.map(value => <option key={value}>{value}</option>)}
      </Control>
    </label>;
  }
  async function run(task) {
    setBusy(true);
    setError('');
    try { await task(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  function upload(key, label) {
    return <div className="oce-upload">
      <label className="oce-file">{label}<input type="file" aria-label={label} accept={accept} disabled={busy} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) run(async () => change(key, await readArtwork(file)));
      }} /><span>{draft[key] ? 'Trocar arquivo' : 'Escolher arquivo'}</span></label>
      {draft[key] && <button type="button" disabled={busy} onClick={() => change(key, '')}>
        {key === 'banner' ? 'Usar banner padrão' : 'Remover imagem'}
      </button>}
    </div>;
  }
  const numeric = { type: 'number', min: 0 };
  return <dialog className="oce" ref={dialog} aria-labelledby="oce-title" onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <form data-preview={preview} onSubmit={event => {
      event.preventDefault();
      if (!busy) run(() => onSave(draft));
    }}>
      <div className="oce-top">
        <h2 id="oce-title">{existing ? 'Editar criatura' : 'Nova criatura'}</h2>
        <button type="button" className="oce-toggle" onClick={() => setPreview(!preview)}>{preview ? 'Voltar ao editor' : 'Ver prévia'}</button>
      </div>
      <div className="oce-fields">
        <fieldset>
          <legend>Identificação</legend>
          {field('name', 'Nome da criatura', { name: 'creature', required: true, pattern: '.*\\S.*', autoFocus: true })}
          {field('vd', 'VD', numeric)}
          {field('element', 'Elemento', { options: elements })}
          {field('size', 'Tamanho', { options: sizes })}
          {field('type', 'Tipo', { placeholder: 'Criatura ou Relíquia' })}
          {field('description', 'Descrição', { rows: 3 })}
        </fieldset>
        <fieldset>
          <legend>Arte e banner</legend>
          {upload('art', 'Imagem da criatura')}
          {upload('banner', 'Banner do elemento')}
          <small className="oce-wide">PNG, JPG, WebP ou AVIF até 8 MB cada. O banner aparece no card e no topo da ficha.</small>
          {draft.art && <label className="oce-wide oce-check"><input type="checkbox" checked={!!draft.scene} onChange={event => change('scene', event.target.checked)} />Imagem com cenário</label>}
        </fieldset>
        <fieldset>
          <legend>Estatísticas</legend>
          {field('hp', 'Pontos de vida', numeric)}
          {field('hurt', 'Machucado', numeric)}
          {field('defense', 'Defesa', numeric)}
          {field('movement', 'Deslocamento', { placeholder: '9 m | 6 quadrados' })}
          {field('presence', 'Presença perturbadora', { rows: 2, placeholder: 'DT, dano mental e imunidade por NEX' })}
          {field('perception', 'Percepção')}
          {field('initiative', 'Iniciativa')}
          {field('senses', 'Sentidos especiais')}
          {field('fortitude', 'Fortitude')}
          {field('reflexes', 'Reflexos')}
          {field('will', 'Vontade')}
          {field('immunities', 'Imunidades')}
          {field('resistances', 'Resistências')}
          {field('weaknesses', 'Vulnerabilidades')}
        </fieldset>
        <fieldset>
          <legend>Atributos e perícias</legend>
          <div className="oce-wide oce-attributes">{attributes.map(key => field(key, key))}</div>
          {field('skills', 'Perícias', { rows: 2 })}
        </fieldset>
        <fieldset>
          <legend>Ataques e habilidades</legend>
          <Entries kind="attacks" label="Ataque" items={draft.attacks} onChange={value => change('attacks', value)} />
          <Entries kind="actions" label="Ação ou habilidade" items={draft.actions} onChange={value => change('actions', value)} />
          {field('enigma', 'Enigma de Medo', { rows: 3 })}
          <Entries kind="extras" label="Campo extra" items={draft.extras} onChange={value => change('extras', value)} />
        </fieldset>
      </div>
      <div className="oce-preview">{children(creatureFromDraft(draft))}</div>
      <div className="oce-bottom">
        {error ? <span role="alert">{error}</span> : <small>Ficha, imagem e banner serão salvos na sua conta de mestre.</small>}
        <button type="button" disabled={busy} onClick={onClose}>Cancelar</button>
        <button className="oce-save" type="submit" disabled={busy}>Salvar criatura</button>
      </div>
    </form>
  </dialog>;
}
