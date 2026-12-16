import React, { useState } from 'react';
import Icon from '@mdi/react';
import { mdiPlus, mdiPencilOutline, mdiRestore } from '@mdi/js';
import { ordemId } from '../../services/ordemSheet';
import { Reveal } from './Disclosure';
import './OrdemCounters.css';

const types = { bar: 'Barra de progresso', number: 'Numérico', marks: 'Marcadores' };
const empty = { name: '', type: 'bar', initial: 0, max: 10, step: 1, color: '', note: '' };

function CounterForm({ counter, onSave, onCancel, onDelete }) {
  const [draft, setDraft] = useState(counter ?? empty);
  const [deleting, setDeleting] = useState(false);
  const numeric = draft.type === 'number';
  const marks = draft.type === 'marks';
  const limit = marks ? 50 : Number.MAX_SAFE_INTEGER;
  const field = key => ({
    value: draft[key] ?? '',
    onChange: event => setDraft({ ...draft, [key]: event.target.value }),
  });

  function save(event) {
    event.preventDefault();
    if (!draft.name.trim()) return;
    const max = draft.max === '' || draft.max == null ? null : Number(draft.max);
    const initial = Number(draft.initial);
    const current = counter ? Number(draft.value) : initial;
    onSave({
      id: counter?.id ?? ordemId(), name: draft.name.trim(), type: draft.type,
      color: draft.color, note: draft.note.trim(), initial, max, step: marks ? 1 : Number(draft.step),
      value: Math.max(numeric ? Number.MIN_SAFE_INTEGER : 0, Math.min(current, max ?? Number.MAX_SAFE_INTEGER)),
    });
  }

  return <form className="os-counter-form" onSubmit={save}>
    <label>Nome do contador<input {...field('name')} required maxLength={70} placeholder="Ex.: Exposição paranormal" /></label>
    <label>Formato<select value={draft.type} onChange={event => {
      const type = event.target.value;
      setDraft({ ...draft, type, max: type === 'number' ? '' : type === 'marks' ? 5 : 10 });
    }}>{Object.entries(types).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
    <label>Valor inicial<input type="number" {...field('initial')} required min={numeric ? Number.MIN_SAFE_INTEGER : 0}
      max={draft.max === '' || draft.max == null ? Number.MAX_SAFE_INTEGER : draft.max} /></label>
    {counter && <label>Valor atual<input type="number" {...field('value')} required min={numeric ? Number.MIN_SAFE_INTEGER : 0}
      max={draft.max === '' || draft.max == null ? Number.MAX_SAFE_INTEGER : draft.max} /></label>}
    <label>{marks ? 'Total de marcadores' : 'Máximo'}<input type="number" {...field('max')} min={1} max={limit}
      placeholder={numeric ? 'Sem limite' : undefined} required={!numeric} /></label>
    {!marks && <label>Passo<input type="number" {...field('step')} min={1} max={Number.MAX_SAFE_INTEGER} required /></label>}
    <div className="os-counter-color">
      <label>Cor<input type="color" aria-label="Cor do contador" value={draft.color || '#dfc598'}
        onChange={field('color').onChange} /></label>
      <button type="button" aria-pressed={!draft.color} onClick={() => setDraft({ ...draft, color: '' })}>Usar tema</button>
    </div>
    <label className="os-counter-wide">Regra ou lembrete<input {...field('note')} maxLength={240} placeholder="Ex.: Reduza em 1 no fim de cada turno" /></label>
    <div className="os-actions os-counter-wide">
      {deleting ? <>
        <span>Excluir este contador?</span>
        <button type="button" onClick={() => setDeleting(false)}>Voltar</button>
        <button type="button" onClick={onDelete}>Confirmar exclusão</button>
      </> : <>
        <button type="submit" className="os-accent" disabled={!draft.name.trim()}>{counter ? 'Salvar alterações' : 'Criar contador'}</button>
        <button type="button" onClick={onCancel}>Cancelar</button>
        {counter && <button type="button" onClick={() => setDeleting(true)}>Excluir</button>}
      </>}
    </div>
  </form>;
}

function CounterCard({ counter, onChange, onDelete }) {
  const [editing, setEditing] = useState(false);
  const { name, type, value, max, initial, step, color, note } = counter;
  const min = type === 'number' ? Number.MIN_SAFE_INTEGER : 0;
  const ceiling = max ?? Number.MAX_SAFE_INTEGER;
  function adjust(next) {
    onChange({ ...counter, value: Math.max(min, Math.min(ceiling, next)) });
  }
  return <article className="os-counter-card" aria-label={name} style={{ '--counter-color': color || 'var(--ink)' }}>
    <header>
      <h4>{name}</h4>
      <button type="button" aria-label={`Reiniciar ${name}`} title={`Voltar a ${initial}`} disabled={editing || value === initial}
        onClick={() => adjust(initial)}><Icon path={mdiRestore} size={.8} /></button>
      <button type="button" aria-label={`Editar ${name}`} title="Editar contador" aria-expanded={editing}
        onClick={() => setEditing(!editing)}><Icon path={mdiPencilOutline} size={.8} /></button>
    </header>
    {note && <p>{note}</p>}
    <div className="os-counter-value">
      <button type="button" aria-label={`Diminuir ${name}`} disabled={editing || value <= min} onClick={() => adjust(value - step)}>−{step > 1 && step}</button>
      <output aria-live="polite" aria-label={`Valor de ${name}`}>{value}{max != null && <small> / {max}</small>}</output>
      <button type="button" aria-label={`Aumentar ${name}`} disabled={editing || value >= ceiling} onClick={() => adjust(value + step)}>+{step > 1 && step}</button>
    </div>
    {type === 'bar' && <progress aria-label={name} max={max} value={value} />}
    {type === 'marks' && <div className="os-counter-marks">
      {Array.from({ length: max }, (_, index) => <button key={index} type="button" disabled={editing}
        aria-label={`${name} · ${index + 1} de ${max}`} aria-pressed={index < value}
        onClick={() => adjust(value === index + 1 ? index : index + 1)} />)}
    </div>}
    <Reveal>{editing && <div><CounterForm counter={counter} onCancel={() => setEditing(false)}
      onDelete={onDelete} onSave={item => { onChange(item); setEditing(false); }} /></div>}</Reveal>
  </article>;
}

export default function OrdemCounters({ counters = [], onChange }) {
  const [creating, setCreating] = useState(false);
  return <section className="os-counters" aria-label="Contadores">
    <div className="os-work-heading">
      <h3>Contadores</h3>
      <button type="button" aria-expanded={creating} onClick={() => setCreating(!creating)}>
        <Icon path={mdiPlus} size={.75} />Novo contador
      </button>
    </div>
    <Reveal>{creating && <div><CounterForm onCancel={() => setCreating(false)}
      onSave={item => { onChange([...counters, item]); setCreating(false); }} /></div>}</Reveal>
    {!creating && !counters.length && <p className="os-muted">Acompanhe rodadas, cargas ou o progresso de uma regra da mesa.</p>}
    {counters.map(counter => <CounterCard key={counter.id} counter={counter}
      onChange={next => onChange(counters.map(item => item.id === next.id ? next : item))}
      onDelete={() => onChange(counters.filter(item => item.id !== counter.id))} />)}
  </section>;
}
