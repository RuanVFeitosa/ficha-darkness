import React from 'react';
import Icon from '@mdi/react';
import { mdiViewGridOutline } from '@mdi/js';
import '../../styles/OrdemCollections.css';

const covers = [
  ['Todas', null],
  ['Livro Base', 'agatha-cenario.jpg'],
  ['Sobrevivendo ao Horror', 'sobrevivendo-ao-horror.png'],
  ['Homebrew', 'transcendencia.png'],
];

export default function CollectionBanners({ label, value, onChange }) {
  return <div className="os-collections" role="group" aria-label={label}>
    {covers.map(([source, image]) => <button type="button" key={source}
      aria-label={source} title={source} aria-pressed={value === source}
      data-source={source} style={image ? { '--collection-cover': 'url("/ordem-salas/' + image + '")' } : undefined}
      onClick={() => onChange(source)}>
      {!image && <Icon path={mdiViewGridOutline} size={.78} aria-hidden="true" />}
      {source}
    </button>)}
  </div>;
}
