import React from 'react';
import Icon from '@mdi/react';
import { mdiArrowTopRight, mdiMapOutline, mdiCardAccountDetailsOutline, mdiMagnify, mdiArrowLeft } from '@mdi/js';
import MasterSystemPanel from '../mestre/MasterSystemPanel';
import PlayerProfile from './PlayerProfile';
import './OrdemPlayerPanel.css';

const areas = [
  { id: 'personagens', label: 'Personagens', icon: mdiCardAccountDetailsOutline, title: 'Meus agentes' },
  { id: 'campanhas', label: 'Campanhas', icon: mdiMapOutline, title: 'Campanhas' },
  { id: 'investigacao', label: 'Investigação', icon: mdiMagnify, title: 'Investigação' },
];

export default function OrdemPlayerPanel({ codigo, mestreId, perfil, onSave, seletor, area, onAreaChange, children }) {
  const current = areas.find(item => item.id === area);
  return <MasterSystemPanel theme="ordem-master ordem-player"
    style={{ '--ordem-master-sigil': 'url("/ordem-dashboard-fundo.png")' }}
    title="Painel do Jogador" menuLabel="Menu do jogador" navLabel="Áreas do jogador"
    areas={areas} area={area} onAreaChange={onAreaChange} seletor={seletor}
    controls={<>
      <strong>{perfil.nome}</strong>
      <a href={mestreId ? '/?mestre=1&sistema=ordem' : '?'}>
        <Icon path={mdiArrowLeft} size={0.8}/>{mestreId ? 'Painel do Mestre' : 'Início'}
      </a>
    </>}
    action={<a href={`?ordem=1&criar=1&jogadorOrigem=${encodeURIComponent(codigo)}`}>
      Criar ficha de Ordem <Icon path={mdiArrowTopRight} size={0.9}/>
    </a>}>
    <div className="pj pj-dashboard pj-refined pj-ordem">
      <header className="op-player-heading">
        <div>
          <small><img src="/logo-ordem-paranormal.png" alt="Ordem Paranormal"/>Arquivo de operações</small>
          <h2>{current.title}</h2>
        </div>
        <PlayerProfile perfil={perfil} onSave={onSave} ordem/>
      </header>
      {children}
    </div>
  </MasterSystemPanel>;
}
