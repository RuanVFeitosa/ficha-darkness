import React from 'react';
import Icon from '@mdi/react';
import { mdiBriefcase, mdiSword, mdiChevronDown, mdiClose, mdiCameraOutline, mdiGuitarAcoustic,
  mdiShoeSneaker, mdiBomb, mdiAmmunition, mdiSmoking, mdiShieldHalfFull, mdiNeedle, mdiPill } from '@mdi/js';
import ElementSymbol from '../ordem/ElementSymbol';
import { equipmentIcons } from '../ordem/equipmentIcons';
import '../../styles/MaterialCard.css';

const circles = ['I','II','III','IV'];
const equipmentSymbols = [
  [/^câmera/i, mdiCameraOutline], [/^instrumento musical/i, mdiGuitarAcoustic],
  [/^tênis/i, mdiShoeSneaker], [/^granada/i, mdiBomb], [/^balas /i, mdiAmmunition],
  [/^cigarro/i, mdiSmoking], [/^placa balística/i, mdiShieldHalfFull],
  [/^seringa/i, mdiNeedle], [/^(analgésico|calmante)/i, mdiPill],
];
function equipmentSymbol(name, category) {
  return equipmentIcons[name] || equipmentSymbols.find(([pattern]) => pattern.test(name))?.[1]
    || (category === 'Armas' ? mdiSword : mdiBriefcase);
}
const gearTextures = {
  '--lib-brush': 'url("/ordem-texturas/34.png")',
  '--lib-stamp': 'url("/ordem-texturas/26.png")',
};
const abilityTexture = { '--lib-sigil': 'url("/ordem-elementos/medo.png")' };
const field = /^(execu[çc][ãa]o|alcance|alvos?(?:,? efeito ou [áa]rea)?|efeito|[áa]rea|dura[çc][ãa]o|resist[êe]ncia|custo)\s*:\s*(.+)$/i;
const variant = /^(discente|verdadeiro)\s*(?:\(([^)]*)\))?\s*:\s*/i;
const stats = [
  ['Dano', /(?:(?:^|[·|;])\s*dano|\bdano(?=\s*:\s*|\s+\d+d\d))\s*:?\s*(\d+d\d+(?:\s*[+-]\s*\d+)?|\d+)\b/im],
  ['Crítico', /\bcr[ií]tico\s*:?\s*((?:\d+(?:[-–]20)?(?:\s*\/?\s*[x×]\d+)?)|[x×]\d+)/i],
  ['Defesa', /\bdefesa\s*:?\s*(\+?\d+)/i],
  ['Categoria', /\bcategoria\s*:?\s*(IV|I{1,3}|[0-4])\b/i],
  ['Espaço', /\bespa[çc]os?\s*:?\s*(\d+(?:[.,]\d+)?)/i],
];
export function displayCategory(item) {
  if (item.categoria && item.categoria !== 'Outros') return item.categoria;
  if (/^arma\s*[:—–-]/i.test(item.titulo) || (stats[0][1].test(item.texto) && stats[1][1].test(item.texto))) return 'Armas';
  if (/^item\s*[:—–-]/i.test(item.titulo) || (stats[3][1].test(item.texto) && stats[4][1].test(item.texto))) return 'Itens';
  return 'Outros';
}

function ritualInfo(lines) {
  const tag = lines[0]?.match(/^[\s[|]*(sangue|morte|energia|conhecimento|medo)\s*(?:[·-]?\s*([1-4]|IV|I{1,3})(?:[º°]?\s*c[ií]rculo)?)?[\s\]|]*$/i);
  if (tag) lines.shift();
  const element = tag?.[1].toLowerCase();
  const circle = circles[Number(tag?.[2])-1] || tag?.[2]?.toUpperCase();
  const fields = [];
  while (field.test(lines[0])) fields.push(lines.shift().match(field));
  const variants = lines.map(line => line.match(variant)).filter(Boolean);
  return { element, circle, fields, variants };
}

function RitualRules({ info }) {
  return <>
    {!!info.variants.length && <div className="lib-costs"><div>Normal</div>
      {info.variants.map(([,name,cost],i) => <div key={i}><b>{cost}</b>{name}</div>)}
    </div>}
    {!!info.fields.length && <dl>{info.fields.map(([,name,value],i) =>
      <div key={i}><dt>{name}:</dt> <dd>{value}</dd></div>)}</dl>}
  </>;
}

function Description({ lines }) {
  const table = lines.findIndex(line => /^tabela\b/i.test(line));
  const paragraphs = [];
  lines.slice(0,table < 0 ? undefined : table).forEach(line => {
    const last = paragraphs[paragraphs.length-1];
    if (last && !/[.!?]$/.test(last) && !variant.test(line) && !/^(?:[-•◆]|\S[^:]{0,25}:)/.test(line)) {
      paragraphs[paragraphs.length-1] += ' '+line;
    } else paragraphs.push(line);
  });
  return <>
    {paragraphs.map((text,i) => {
      const label = text.match(variant)?.[0];
      return <p key={i}>{label && <strong>{label}</strong>}{text.slice(label?.length || 0)}</p>;
    })}
    {table >= 0 && <details className="lib-table"><summary>{lines[table]}</summary>
      <div className="lobby-text">{lines.slice(table+1).join('\n')}</div></details>}
  </>;
}

export default function MaterialCard({ item, category, manage, children }) {
  const ability = ['Habilidades','Poderes'].includes(category);
  const gear = ['Armas','Itens'].includes(category);
  const lines = item.texto.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length > 1 && lines[0] === item.titulo) lines.shift();
  const info = category === 'Rituais' ? ritualInfo(lines) : null;
  const kind = ability ? 'ability' : gear ? 'gear' : info ? 'ritual' : 'plain';
  const label = category === 'Habilidades' ? 'habilidade' : 'poder';
  const group = ability && /^(classe|origem|trilha|paranormal|geral)$/i.test(lines[0]) ? lines.shift() : label;
  if (ability && lines[0]?.startsWith(item.titulo) && /^[.:]\s+/.test(lines[0].slice(item.titulo.length))) {
    lines[0] = lines[0].slice(item.titulo.length+1).trim();
  }
  const texture = info?.element ? { '--lib-texture': 'url("/ordem-texturas/'+info.element+'.jpg")' } : undefined;
  return <details className={'lib-card lib-'+kind} style={gear ? gearTextures : ability ? abilityTexture : texture} data-element={info?.element} open={ability}>
    <summary>
      {info?.element && <ElementSymbol element={info.element} />}
      {gear && <i aria-hidden="true"><Icon size={1.35} path={equipmentSymbol(item.titulo, category)} /></i>}
      <div className="lib-heading">
        {ability && <small>{group}</small>}
        <strong>{info?.circle && <small>{info.circle}</small>}{item.titulo}</strong>
        {info?.element && <small>{info.element}</small>}
        {gear && <div className="lib-stats">{stats.map(([name,re]) => {
          const value = item.texto.match(re)?.[1];
          return value && <div key={name}>{name} <b>{value}</b></div>;
        })}</div>}
      </div>
      <Icon className="lib-arrow" path={mdiChevronDown} size={.85} aria-hidden="true" />
      {ability && <Icon className="lib-close" path={mdiClose} size={.85} aria-hidden="true" />}
    </summary>
    <div className="lib-body">
      {info && <RitualRules info={info} />}
      {kind === 'plain' ? <div className="lobby-text">{item.texto}</div> : <Description lines={lines} />}
      <div className="lib-footer">
        {ability && manage ? <details><summary>Gerenciar {label}</summary>{children}</details> : children}
        <div className="lib-source">{item.tipo}{item.fonte && <> · <span>{item.fonte} · pág. {item.pagina}</span></>}</div>
      </div>
    </div>
  </details>;
}
