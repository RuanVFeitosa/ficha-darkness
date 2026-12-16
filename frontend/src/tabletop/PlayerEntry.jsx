import React from 'react';
import { darknessTabletopEnabled, preferredView, rememberView } from './entry';

export default function PlayerEntry({ selected, onSelect }) {
  if (!darknessTabletopEnabled) return null;
  return <div>
    <label><input type="checkbox" checked={selected} onChange={e => onSelect(e.target.checked)} /> Darkness Tabletop</label>
    {selected && <label>Vista para mapas 3D
      <select defaultValue={preferredView()} onChange={e => rememberView(e.target.value)}>
        <option value="model">3D</option>
        <option value="iso">2.5D leve</option>
        <option value="top">2D superior</option>
      </select>
    </label>}
  </div>;
}
