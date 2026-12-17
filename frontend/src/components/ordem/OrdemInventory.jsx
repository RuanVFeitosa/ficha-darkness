import CollectionBanners from './CollectionBanners';
import { AnimatedDetails } from './Disclosure';
import React, { useEffect, useRef, useState } from 'react';
import Icon from '@mdi/react';
import { mdiAmmunition, mdiBriefcase, mdiChevronDown, mdiDiamond, mdiShield, mdiSword } from '@mdi/js';
import { equipmentIcons } from './equipmentIcons';
import { normalizeOrdem, ordemId } from '../../services/ordemSheet';
import './OrdemInventory.css';

const categories = ['0', 'I', 'II', 'III', 'IV'];
const types = {
  arma: { label: 'Arma', title: 'Nova arma', fields: {
    proficiency: ['Proficiência', ['Armas simples', 'Armas táticas', 'Armas pesadas']],
    weaponType: ['Tipo', ['Corpo a corpo', 'Disparo', 'Fogo']],
    grip: ['Empunhadura', ['Leve', 'Uma mão', 'Duas mãos']],
    damage: ['Dano', '1d4'], secondaryDamage: ['Dano secundário', ''],
    critical: ['Crítico', 20, 1, 20], multiplier: ['Multiplicador', 2, 1],
    damageType: ['Tipo de dano', ['Balístico', 'Corte', 'Impacto', 'Perfuração', 'Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo']],
    range: ['Alcance', ['—', 'Curto', 'Médio', 'Longo', 'Extremo']],
  }, upgrades: true },
  municao: { label: 'Munição', title: 'Nova munição' },
  protecao: { label: 'Proteção', title: 'Nova proteção', fields: { defense: ['Defesa', 1, 0] }, upgrades: true },
  geral: { label: 'Geral', title: 'Novo item', fields: { tag: ['Tag', ''] }, upgrades: true },
  amaldicoado: { label: 'Item amaldiçoado', title: 'Novo item amaldiçoado', fields: {
    element: ['Elemento', ['Conhecimento', 'Energia', 'Medo', 'Morte', 'Sangue']],
  } },
};

const ranks = [
  [200, 'Agente de elite', 'Ilimitado', [3, 3, 3, 2]],
  [100, 'Oficial de operações', 'Alto', [3, 3, 2, 1]],
  [50, 'Agente especial', 'Médio', [3, 2, 1, 0]],
  [20, 'Operador', 'Médio', [3, 1, 0, 0]],
  [0, 'Recruta', 'Baixo', [2, 0, 0, 0]],
];

function itemMetadata(item) {
  const detail = item.detail ?? '';
  return {
    category: item.category ?? detail.match(/(?:^| · )Categoria (0|IV|III|II|I)(?= · |$)/)?.[1] ?? '0',
    spaces: item.spaces ?? Number(detail.match(/(?:^| · )Espaços (\d+)(?= · |$)/)?.[1] ?? 1),
    quantity: item.quantity ?? 1,
  };
}

const typeIcons = { arma: mdiSword, municao: mdiAmmunition, protecao: mdiShield, geral: mdiBriefcase, amaldicoado: mdiDiamond };
const namedIcons = new Map(Object.entries(equipmentIcons).map(([name, path]) => [normalizeOrdem(name), path]));

const itemTextures = {
  '--item-stamp': 'url("/ordem-texturas/26.png")',
  '--item-brush': 'url("/ordem-texturas/34.png")',
};

export function ItemSummary({ item, attack }) {
  const { category, spaces, quantity } = itemMetadata(item);
  const legacy = new Map((item.detail ?? '').split(' · ').map(part => {
    const [label, ...value] = part.split(' ');
    return [label, value.join(' ')];
  }));
  const icon = namedIcons.get(normalizeOrdem(item.catalogKey || item.name)) ?? (attack ? mdiSword : typeIcons[item.type]) ?? mdiBriefcase;
  const critical = item.type === 'arma'
    ? `${Number(item.critical) === 20 ? '' : item.critical ?? ''}x${item.multiplier ?? 2}`
    : legacy.get('Crítico');
  const stats = [
    ['Perícia', attack?.skill],
    ['Dano', attack ? attack.detail : item.damage ? [item.damage, item.secondaryDamage].filter(Boolean).join(' + ') : legacy.get('Dano')],
    ['Crítico', critical],
    ['Alcance', item.range ?? legacy.get('Alcance')],
    ['Defesa', item.defense != null ? `+${item.defense}` : legacy.get('Defesa')],
    ['Elemento', item.element],
    ['Tag', item.tag],
    ['Categoria', attack ? item.category ?? legacy.get('Categoria') : category],
    ['Espaço', attack ? item.spaces ?? legacy.get('Espaços') : item.spaces == null && legacy.get('Espaços') === 'especiais' ? 'Especiais' : spaces],
  ];
  return <summary style={itemTextures}>
    <span className="os-item-icon" aria-hidden="true">
      {item.image ? <img src={item.image} alt="" /> : <Icon path={icon} size={1.35} />}
    </span>
    <strong>{attack?.name ?? item.name}{!attack && quantity > 1 && ` × ${quantity}`}</strong>
    <Icon className="os-item-chevron" path={mdiChevronDown} size={.85} aria-hidden="true" />
    <span className="os-item-stats">
      {stats.map(([label, value]) => value != null && value !== '' && value !== '—' &&
        <span key={label}>{label} <b>{value}</b></span>)}
    </span>
  </summary>;
}

function Field({ name, definition, draft, setField }) {
  const [label, initial, min, max] = definition;
  const props = { value: draft[name] ?? (Array.isArray(initial) ? initial[0] : initial),
    onChange: event => setField(name, event.target.value) };
  return <label>{label}{Array.isArray(initial)
    ? <select {...props}>{initial.map(option => <option key={option}>{option}</option>)}</select>
    : <input {...props} type={typeof initial === 'number' ? 'number' : 'text'} min={min} max={max} step={name === 'spaces' ? 0.25 : undefined}
        required={typeof initial === 'number' || name === 'damage'} />}</label>;
}

const formatting = [['Negrito', '**'], ['Itálico', '*'], ['Sublinhado', '__']];

function Description({ value }) {
  return <p className="os-inventory-description">{value.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|__[^_\n]+__)/).map((part, index) => {
    if (index % 2 === 0) return part;
    if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('__')) return <u key={index}>{part.slice(2, -2)}</u>;
    return <em key={index}>{part.slice(1, -1)}</em>;
  })}</p>;
}

function ItemEditor({ type, item, onSave, onClose }) {
  const config = types[type];
  const dialog = useRef(null);
  const description = useRef(null);
  const imageRead = useRef(null);
  const [imageError, setImageError] = useState('');
  const [draft, setDraft] = useState(() => ({
    ...Object.fromEntries(Object.entries(config.fields ?? {}).map(([name, [, value]]) => [name, Array.isArray(value) ? value[0] : value])),
    name: '', category: type === 'amaldicoado' ? 'II' : '0', spaces: 1, quantity: 1, upgrades: [], image: '',
    ...item, ...(item && itemMetadata(item)), description: item?.description ?? item?.detail ?? '',
  }));
  const setField = (name, value) => setDraft(previous => ({ ...previous, [name]: value }));
  useEffect(() => {
    const modal = dialog.current;
    if (modal.showModal && !modal.open) modal.showModal();
    else modal.setAttribute('open', '');
    return () => {
      if (imageRead.current?.readyState === FileReader.LOADING) imageRead.current.abort();
    };
  }, []);

  function loadImage(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    imageRead.current?.abort();
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 512 * 1024) {
      setImageError('Use uma imagem PNG, JPG, WebP ou GIF de até 512 KB.');
      return;
    }
    setImageError('');
    const reader = new FileReader();
    imageRead.current = reader;
    reader.onload = () => setField('image', reader.result);
    reader.onerror = () => setImageError('Não foi possível ler a imagem.');
    reader.readAsDataURL(file);
  }

  function format(marker) {
    const input = description.current;
    const { selectionStart: start, selectionEnd: end } = input;
    const text = draft.description;
    setField('description', text.slice(0, start) + marker + text.slice(start, end) + marker + text.slice(end));
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + marker.length, end + marker.length);
    });
  }

  return <dialog className="os-inventory-editor" ref={dialog} aria-labelledby="os-inventory-editor-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!draft.name.trim() || imageRead.current?.readyState === FileReader.LOADING) return;
      onSave({ ...draft, id: item?.id ?? ordemId(), type, name: draft.name.trim(),
        spaces: Number(draft.spaces), quantity: Number(draft.quantity), upgrades: draft.upgrades.map(value => value.trim()).filter(Boolean) });
    }}>
      <header><h2 id="os-inventory-editor-title">{item ? `Editar ${config.label.toLowerCase()}` : config.title}</h2>
        <button type="button" onClick={onClose} aria-label="Fechar">×</button></header>
      <div className="os-inventory-editor-body">
        <label>Nome<input required value={draft.name} onChange={event => setField('name', event.target.value)} /></label>
        <div className="os-inventory-fields">
          {Object.entries(config.fields ?? {}).map(([name, definition]) => <Field key={name} {...{ name, definition, draft, setField }} />)}
          <Field name="category" definition={['Categoria', categories]} {...{ draft, setField }} />
          <Field name="spaces" definition={['Espaços', 1, 0]} {...{ draft, setField }} />
          <Field name="quantity" definition={['Quantidade', 1, 1]} {...{ draft, setField }} />
        </div>
        {config.upgrades && <fieldset className="os-inventory-upgrades"><legend>Melhorias</legend>
          {draft.upgrades.map((upgrade, index) => <div key={index} className="os-inventory-fields">
            <input aria-label={`Melhoria ${index + 1}`} value={upgrade}
              onChange={event => setField('upgrades', draft.upgrades.map((value, position) => position === index ? event.target.value : value))} />
            <button type="button" onClick={() => setField('upgrades', draft.upgrades.filter((_, position) => position !== index))}>Remover</button>
          </div>)}
          <button type="button" onClick={() => setField('upgrades', [...draft.upgrades, ''])}>Adicionar melhoria</button>
        </fieldset>}
        <label>Imagem<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={loadImage} /></label>
        {draft.image && <div className="os-inventory-image"><img src={draft.image} alt="Prévia do item" />
          <button type="button" onClick={() => { imageRead.current?.abort(); setField('image', ''); }}>Remover imagem</button></div>}
        {imageError && <p role="alert">{imageError}</p>}
        <div className="os-inventory-text">
          <label htmlFor="os-inventory-description">Descrição</label>
          <div className="os-inventory-fields" role="group" aria-label="Formatação da descrição">
            {formatting.map(([label, marker]) => <button type="button" key={label} onClick={() => format(marker)}>{label}</button>)}
          </div>
          <textarea id="os-inventory-description" ref={description} rows={5} value={draft.description}
            onChange={event => setField('description', event.target.value)} />
        </div>
      </div>
      <footer><button type="button" onClick={onClose}>Cancelar</button>
        <button className="os-inventory-primary" disabled={!draft.name.trim()}>{item ? 'Salvar' : 'Adicionar'}</button></footer>
    </form>
  </dialog>;
}

export default function OrdemInventory({ sheet, onChange, onPrestige, onOpenCatalog }) {
  const [source, setSource] = useState('Todas');
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState(null);
  const inventory = sheet.inventory;
  const prestige = sheet.inventoryPrestige ?? 0;
  const [, rank, credit, limits] = ranks.find(([threshold]) => prestige >= threshold) ?? ranks.at(-1);
  const strength = Number(sheet.attributes.FOR);
  const capacity = strength > 0 ? strength * 5 : 2;
  const counts = Object.fromEntries(categories.map(category => [category, 0]));
  let load = 0;
  for (const item of inventory) {
    const { category, spaces, quantity } = itemMetadata(item);
    counts[category] += quantity;
    load += spaces * quantity;
  }
  const visible = inventory.filter(item => (source === 'Todas' || (item.source || (item.catalogKey ? 'Livro Base' : 'Homebrew')) === source)
    && normalizeOrdem(item.name).includes(normalizeOrdem(query.trim())));

  return <div className="os-inventory">
    <div className="os-work-heading"><h2>Inventário</h2><button type="button" onClick={onOpenCatalog}>Adicionar do catálogo</button></div>
    <CollectionBanners label="Coleções do inventário" value={source} onChange={setSource} />
    <label>Filtrar itens<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div className="os-inventory-stats">
      <label>Pontos de prestígio<input type="number" min="0" value={prestige}
        onChange={event => onPrestige(Math.max(0, Number(event.target.value)))} /></label>
      <div><span>Patente</span><strong>{rank}</strong></div>
      <div><span>Limite de crédito</span><strong>{credit}</strong></div>
      <div><span>Carga atual / máxima</span><strong data-over={load > capacity}>{load} / {capacity}</strong></div>
    </div>
    <table className="os-inventory-counts">
      <thead><tr><th scope="col">Categoria</th>{categories.slice(1).map(category => <th scope="col" key={category}>{category}</th>)}</tr></thead>
      <tbody><tr><th scope="row">Limite de itens</th>{limits.map((limit, index) => <td key={categories[index + 1]}>{limit}</td>)}</tr>
        <tr><th scope="row">No inventário</th>{categories.slice(1).map((category, index) => <td key={category}
          data-over={counts[category] > limits[index]}>{counts[category]}</td>)}</tr></tbody>
    </table>
    <div className="os-inventory-new" role="group" aria-label="Criar item"><strong>Novo</strong>
      {Object.entries(types).map(([type, config]) => <button type="button" key={type}
        onClick={() => setEditor({ type })}>{config.label}</button>)}</div>
    {visible.length === 0 && <p>{inventory.length ? 'Nenhum item corresponde ao filtro.' : 'Seu inventário está vazio.'}</p>}
    {visible.map(item => {
      const config = types[item.type];
      return <AnimatedDetails className="os-inventory-item" key={item.id}>
        <ItemSummary item={item} />
        <div className="os-inventory-item-content">
          {item.image && <img src={item.image} alt="" />}
          {config && <small>{[config.label, item.tag, item.element].filter(Boolean).join(' · ')}</small>}
          {config && <dl>{Object.entries(config.fields ?? {}).filter(([key]) => item[key] && !['tag', 'element'].includes(key))
            .map(([key, [label]]) => <div key={key}><dt>{label}</dt><dd>{item[key]}</dd></div>)}</dl>}
          {(item.description ?? item.detail) && <Description value={item.description ?? item.detail} />}
          {!!item.upgrades?.length && <ul aria-label="Melhorias">{item.upgrades.map((upgrade, index) => <li key={index}>{upgrade}</li>)}</ul>}
          <footer><button type="button" aria-label={`Remover ${item.name}`} onClick={() => onChange(inventory.filter(entry => entry.id !== item.id))}>Remover</button>
            <button type="button" aria-label={`Editar ${item.name}`} onClick={() => setEditor({ type: config ? item.type : 'geral', item })}>Editar</button></footer>
        </div>
      </AnimatedDetails>;
    })}
    {editor && <ItemEditor {...editor} onClose={() => setEditor(null)} onSave={item => {
      onChange(editor.item ? inventory.map(entry => entry.id === item.id ? item : entry) : [...inventory, item]);
      setSource('Todas');
      setEditor(null);
    }} />}
  </div>;
}
