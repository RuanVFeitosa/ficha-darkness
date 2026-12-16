import React, { useRef, useState } from 'react';
import { mdiAccountMultipleOutline, mdiLogout, mdiMenu, mdiClose } from '@mdi/js';
import Icon from '@mdi/react';
import '../../styles/MasterAccounts.css';
import '../../styles/PainelMestreOrdem.css';

export default function MasterSystemPanel({ theme, style, usuario, onSair, seletor, navLabel, areas, area, onAreaChange, action, children,
  title = 'Painel do Mestre', menuLabel = 'Menu do mestre', controls }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const hero = useRef(null);
  const current = areas.find(item => item.id === area);
  function selectArea(id) {
    onAreaChange(id);
    setOpen(false);
    hero.current.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }

  return <main className={`master-accounts master-system-panel ${theme}`} style={style}>
    <aside className="master-system-bar" onKeyDown={event => {
      if (open && event.key === 'Escape') {
        setOpen(false);
        menu.current.focus();
      }
    }}>
      <div className="ms-switcher">
        {seletor}
        <button className="ms-toggle" type="button" ref={menu} aria-label={menuLabel} aria-expanded={open} aria-controls="ms-tools" onClick={() => setOpen(!open)}>
          <Icon path={open ? mdiClose : mdiMenu} size={1} />
        </button>
      </div>
      <div id="ms-tools" className="ms-tools" data-open={open}>
        <nav className="master-system-nav" aria-label={navLabel}>
          {areas.map(({ id, label, icon }) => <button key={id} type="button" aria-current={area === id ? 'page' : undefined} onClick={() => selectArea(id)}>
            <Icon path={icon} size={0.85} />{label}
          </button>)}
        </nav>
        <div className="master-system-controls">
          {controls ?? <><strong>{usuario.nome}</strong>
          <a href="/?mestre=1&personagens=1"><Icon path={mdiAccountMultipleOutline} size={0.8} />Meus personagens</a>
          <button type="button" onClick={onSair}><Icon path={mdiLogout} size={0.8} />Sair da conta</button></>}
        </div>
      </div>
    </aside>
    <div className="master-system-inner">
      <header className="master-system-hero">
        <div>
          <p><Icon path={current.icon} size={0.75} />{current.label}</p>
          <h1 tabIndex={-1} ref={hero}>{title}</h1>
        </div>
        {action}
      </header>
      {children}
    </div>
  </main>;
}
