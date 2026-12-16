import React from 'react';
import SceneMedia from '../../components/tabletop/SceneMedia';
import FlatViewport from './FlatViewport';
import { toWorld, toLegacy } from '../core/coordinates';

export default function PlaneStage({ map, media, tokens, selected, onMove, onSelect }) {
  const { columns, rows, visible } = map.grid;
  function move(event) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = 100 * (event.clientX - box.left) / box.width;
    const y = 100 * (event.clientY - box.top) / box.height;
    if (x >= 0 && x <= 100 && y >= 0 && y <= 100) onMove(toWorld(map, { x, y }));
  }
  return <FlatViewport ratio={columns / rows}><div className="ud-plane" onClick={move}>
    <SceneMedia media={media} alt={map.name} draggable={false} />
    {visible && <div className="ud-grid" style={{ backgroundSize: (100 / columns) + '% ' + (100 / rows) + '%' }} />}
    {tokens.map(token => {
      const { x, y } = toLegacy(map, token.position);
      return <button key={token.key} type="button" className="ud-token" aria-label={'Selecionar ' + token.name}
        aria-pressed={selected === token.tokenId} aria-disabled={!token.movable}
        style={{ left: x + '%', top: y + '%', '--accent': token.color }}
        onClick={event => { event.stopPropagation(); if (token.movable) onSelect(token.tokenId); }}>
        {token.name[0]}
      </button>;
    })}
  </div></FlatViewport>;
}
