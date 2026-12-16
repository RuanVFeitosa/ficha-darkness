import React, { memo } from 'react';
import FlatViewport from './FlatViewport';
import { projectIso, unprojectIso } from '../core/isometric';

// Apenas as primitivas da campanha de exemplo. Nenhum GLB é lido nesta vista.
function box(view, x, z, width, depth, y, height, colors) {
  function corner(a, b, h) {
    const { u, v } = projectIso(view, { x: x + a * width / 2, y: h, z: z + b * depth / 2 });
    return u + ',' + v;
  }
  const top = y + height;
  const a = corner(-1, -1, top), b = corner(1, -1, top), c = corner(1, 1, top), d = corner(-1, 1, top);
  if (!height) return <polygon points={[a,b,c,d].join(' ')} stroke="#192124" fill={colors[0]} />;
  const e = corner(1, -1, y), f = corner(1, 1, y), g = corner(-1, 1, y);
  return <g stroke="#192124" strokeWidth="1.6" strokeLinejoin="round">
    <polygon points={[d,c,f,g].join(' ')} fill={colors[1]} />
    <polygon points={[b,c,f,e].join(' ')} fill={colors[2]} />
    <polygon points={[a,b,c,d].join(' ')} fill={colors[0]} />
  </g>;
}

const wood = ['#b88a58', '#815c3f', '#513e33'];
const steel = ['#82908a', '#435150', '#293536'];

const Room = memo(function Room({ model, view }) {
  const items = [...model.assets].sort((a,b) => (a.x + a.z) - (b.x + b.z));
  return <>
    {box(view, 0, 0, 10, 6, -0.17, 0.17, steel)}
    {Array.from({ length: 60 }, (_, i) =>
      <g key={i}>{box(view, i % 10 - 4.5, Math.floor(i / 10) - 2.5, 1, 1, 0, 0, ['#465351'])}</g>)}
    {items.map(({ instanceId, asset, x, z }) => {
      const block = (w,d,y,h,palette = wood) => box(view,x,z,w,d,y,h,palette);
      return <g key={instanceId} onClick={event => event.stopPropagation()}>
        {asset.kind === 'crate' && block(.75,.75,0,.75)}
        {asset.kind === 'wall' && block(.16,1.8,0,1.3,steel)}
        {asset.kind === 'shelf' && <>
          {block(1.15,.32,0,1.8,['#745d48','#3c342c','#46382d'])}
          {[.35,.85,1.35,1.75].map(h => <g key={h}>{block(1.12,.4,h,.06)}</g>)}
        </>}
        {asset.kind === 'table' && <>
          {[-.6,.6].map(dx => [-.28,.28].map(dz =>
            <g key={dx + ':' + dz}>{box(view,x+dx,z+dz,.12,.12,0,.7,wood)}</g>))}
          {block(1.5,.85,.65,.14)}
        </>}
      </g>;
    })}
  </>;
});

export default function IsoStage({ media, model, tokens, selected, onSelect, onMove }) {
  const view = media.isometric;
  function move(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const point = unprojectIso(view, (event.clientX - bounds.left) * view.width / bounds.width,
      (event.clientY - bounds.top) * view.height / bounds.height);
    if (Math.abs(point.x) <= 5 && Math.abs(point.z) <= 3) onMove(point);
  }
  return <FlatViewport ratio={view.width / view.height}>
    <svg className="ud-iso" viewBox={`0 0 ${view.width} ${view.height}`} aria-label="Depósito isométrico" onClick={move}>
      <Room model={model} view={view} />
      {tokens.map(token => {
        const { u, v } = projectIso(view, token.position);
        return <g key={token.key} transform={`translate(${u} ${v})`} onClick={event => {
          event.stopPropagation();
          if (token.movable) onSelect(token.tokenId);
        }}>
          <ellipse rx="35" ry="19" fill="#0c1619" stroke={selected === token.tokenId ? token.color : '#283132'} strokeWidth="4" />
          <circle cy="-32" r="26" fill={token.color} stroke="#132020" strokeWidth="3" />
          <text y="-24" fontSize="24" fontWeight="bold" fill="#131f20" textAnchor="middle">{token.name[0]}</text>
        </g>;
      })}
    </svg>
  </FlatViewport>;
}
