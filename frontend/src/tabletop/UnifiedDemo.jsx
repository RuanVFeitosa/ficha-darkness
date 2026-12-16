import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import ProtocolLogo from '../components/ui/ProtocolLogo';
import CombatTurnControls from '../components/tabletop/CombatTurnControls';
import { demoCampaign as campaign } from './demoCampaign';
import { localDemoTransport } from './localDemoTransport';
import { createSession } from './core/session';
import { sceneCatalog } from './core/sceneCatalog';
import './UnifiedDemo.css';

const PlaneStage = lazy(() => import('./stages/PlaneStage'));
const IsoStage = lazy(() => import('./stages/IsoStage'));
const ModelStage = lazy(() => import('./stages/ModelStage'));
const maps = sceneCatalog(campaign).flatMap(scene => scene.entries.map(entry => ({ ...entry, sceneId: scene.id })));

class StageBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p role="alert">Não foi possível abrir o mapa. Tente a vista 2.5D leve ou peça ao mestre para voltar ao Arquivo central.</p>
      : this.props.children;
  }
}

export default function UnifiedDemo({ player = false }) {
  const session = useRef(null);
  const [snapshot, setSnapshot] = useState(null);
  const [selected, setSelected] = useState('m');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [combatOpen, setCombatOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [light, setLight] = useState(() => {
    try { return sessionStorage.getItem('darkness:demo:light') === '1'; } catch { return false; }
  });
  function changeView() {
    setLight(!light);
    try { sessionStorage.setItem('darkness:demo:light', light ? '0' : '1'); } catch { /* preferência em memória */ }
  }
  useEffect(() => {
    const transport = localDemoTransport(campaign, player ? { sheetId: 'marcos' } : { master: true });
    const failure = () => {
      if (session.current === controller) setError('Não foi possível sincronizar. Verifique o armazenamento local.');
    };
    const controller = createSession(campaign.id, transport, value => {
      setSnapshot(value);
      setError('');
    }, failure);
    session.current = controller;
    controller.connect().catch(failure);
    const refresh = () => controller.refresh().catch(failure);
    window.addEventListener('focus', refresh);
    return () => {
      session.current = null;
      controller.disconnect();
      window.removeEventListener('focus', refresh);
    };
  }, [player, attempt]);

  async function command(run) {
    const controller = session.current;
    if (!controller || pending) return;
    setPending(true);
    setError('');
    try {
      await run(controller);
    } catch {
      if (session.current !== controller) return;
      try {
        await controller.refresh();
        setError('A ação não foi confirmada. Confira a sessão atualizada e tente novamente.');
      } catch { setError('Não foi possível recuperar a sessão local.'); }
    } finally { setPending(false); }
  }

  const map = maps.find(entry => entry.key === snapshot?.mapKey);
  const tokens = (snapshot?.instances || []).filter(t => t.position).map(t => {
    const identity = campaign.tokens.find(item => item.id === t.tokenId);
    return { ...t, name: identity.nome, color: identity.color, movable: !player || t.sheetId === 'marcos' };
  });
  const active = tokens.find(t => t.tokenId === selected && t.movable);
  const entries = snapshot?.initiative || [];
  const turn = snapshot?.turn;
  const current = entries.find(entry => entry.chave === turn?.chave);
  const scene = campaign.cenas.find(item => item.id === map?.sceneId);
  const media = scene?.mapasBatalha.find(item => item.id === map.mediaId);
  const model = campaign.mapas3D.find(item => item.id === map?.modelId);
  const iso = Boolean(media?.isometric && light);
  const Stage = iso ? IsoStage : map?.source === '3d' ? ModelStage : PlaneStage;

  return <main className="unified-demo">
    <header>
      <ProtocolLogo />
      <div><small>Demo local · {player ? 'Jogador' : 'Mestre'}</small><h1>{campaign.nome}</h1></div>
      <a href={player ? '?demoUnificada=1' : '?demoUnificada=1&visao=jogador'} target="_blank" rel="noreferrer">
        Abrir como {player ? 'mestre' : 'jogador'} ↗
      </a>
    </header>
    <nav aria-label="Mapas da campanha">{maps.map(entry =>
      <button key={entry.key} type="button" aria-pressed={map?.key === entry.key}
        disabled={player || pending || !snapshot || entry.key === map?.key}
        onClick={() => command(controller => controller.activate(entry.key))}>
        <small>{entry.source.toUpperCase()}</small> {entry.name}
      </button>)}
      <button className="ud-light" aria-pressed={light} onClick={changeView} title="Usar vista isométrica quando disponível">2.5D leve</button>
    </nav>
    <section className="ud-stage" aria-label={map?.name || 'Palco'}>
      {error && <div role="alert" className="ud-error">{error} <button onClick={() => { setError(''); setAttempt(n => n + 1); }}>Reconectar</button></div>}
      {!snapshot ? <p role="status">Carregando sessão…</p> : !map ? <p>Aguardando o mestre apresentar um mapa.</p> :
        <StageBoundary key={snapshot.generation + ':' + iso}>
          <Suspense fallback={<p role="status">Carregando mapa…</p>}>
            <Stage map={map} media={media} model={model} tokens={tokens} selected={active?.tokenId}
              onSelect={setSelected} onMove={position => active && command(controller => controller.move(active.key, position))} />
          </Suspense>
        </StageBoundary>}
      {!player && combatOpen && snapshot && <aside className="ud-combat" aria-label="Combate">
        <CombatTurnControls entries={entries} turn={turn} busy={pending}
          onAction={(action, target) => command(controller => controller.turn(action, target))} />
        <small>Iniciativa</small>
        {entries.map(entry => <form key={entry.chave + ':' + entry.valor} onSubmit={event => {
          event.preventDefault();
          const value = event.currentTarget.elements.score.valueAsNumber;
          if (value !== entry.valor) command(controller => controller.setInitiative(entry.chave, value));
        }}>
          <label>{entry.nome}<input name="score" type="number" required min="0" step="1"
            aria-label={'Iniciativa de ' + entry.nome} defaultValue={entry.valor} disabled={pending} /></label>
          <button disabled={pending} aria-label={'Salvar iniciativa de ' + entry.nome}>Salvar</button>
        </form>)}
        {turn && <button disabled={pending} onClick={() => command(controller => controller.turn('finish'))}>Encerrar combate</button>}
      </aside>}
    </section>
    <footer>
      <div className="ud-party" aria-label="Ordem de iniciativa">
        {player ? <small>Iniciativa</small> : <button disabled={!snapshot} aria-expanded={combatOpen}
          onClick={() => setCombatOpen(open => !open)}>Combate</button>}
        {entries.map(person => {
          const token = tokens.find(t => t.sheetId === person.chave);
          return token && <button key={person.chave} type="button" disabled={!token.movable} aria-pressed={selected === token.tokenId}
            aria-current={current === person ? 'step' : undefined}
            style={{ '--accent': token.color }} onClick={() => setSelected(token.tokenId)}>
            <b>{person.valor}</b> {token.name}
          </button>;
        })}
      </div>
      <strong aria-live="polite">{current && `Rodada ${turn.rodada} · ${current.nome} · ${turn.estado === 'ativo' ? 'Jogando agora' : 'Turno encerrado'}`}</strong>
      <div aria-live="polite">{pending ? 'Salvando…' : active && <>Toque no piso para mover <strong>{active.name}</strong>.</>}
        {map?.source === '3d' && !iso && <span> Arraste para girar.</span>}</div>
    </footer>
  </main>;
}
