import React, { useEffect, useRef, useState } from 'react';
import { buscarCampanhaPorCodigo, obterEstadoToken3D, ouvirCampanha, salvarEstadoToken3D } from '../../services/mesaApi';
import { placeEncounterToken3D } from '../../utils/placeEncounterToken3D';
import { mergeTokenSnapshots, mergeTokenUpdate } from '../../utils/tabletopTokenState';
import { visibleToPlayer } from '../../utils/tabletopExploration';
import { tokenIsInScene } from '../../utils/tokenSceneScope';
import { initiativeOrder } from '../../utils/initiativeOrder';
import PlayerInitiativeBar from '../../components/tabletop/PlayerInitiativeBar';
import useTabletopTokenSync from '../../components/tabletop/useTabletopTokenSync';
import useCampaignState from '../useCampaignState';
import SessionBridge from '../SessionBridge';
import { onFloor, project } from '../core/mapProjection';
import { readView, signal } from '../mapViews';
import { useImage } from '../ViewControls';
import FlatViewport from './FlatViewport';

export default function LightStage({ session, map, master, sheetId, mode, source, change }) {
  const [campaign, update] = useCampaignState(session);
  const [stored, setStored] = useState(null);
  const [selected, select] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const down = useRef(null);
  const { id, codigo, cenaAtiva } = campaign;
  const { version, key } = source;
  const data = stored?.version === version ? stored.data : null;
  const url = useImage(data?.blob);
  const view = data?.view;

  useEffect(() => {
    let sequence = 0;
    const load = async event => {
      if (event?.type === 'storage' && event.key !== signal) return;
      const request = ++sequence;
      try {
        const result = await readView({ key, version }, mode);
        if (sequence === request) setStored({ version, data: result });
      } catch {
        if (sequence === request) setStored({ version, data: null, failed: true });
      }
    };
    load();
    for (const event of ['storage', 'focus', signal]) window.addEventListener(event, load);
    return () => {
      sequence++;
      for (const event of ['storage', 'focus', signal]) window.removeEventListener(event, load);
    };
  }, [key, version, mode]);

  useTabletopTokenSync(codigo, true, tokens => update(previous => ({
    ...previous, tokens: mergeTokenSnapshots(previous.tokens, tokens),
  })));
  useEffect(() => {
    let active = true, timer, sequence = 0;
    const stop = ouvirCampanha(id, event => {
      if (event?.table === 'tokens_mapa') {
        update(previous => {
          const tokens = previous.tokens || [];
          if (event.eventType === 'DELETE') return { ...previous, tokens: tokens.filter(t => t.id !== event.old.id) };
          const saved = event.new;
          const old = tokens.find(t => t.id === saved.id);
          return { ...previous, tokens: [...tokens.filter(t => t !== old), mergeTokenUpdate(old, saved)] };
        });
        return;
      }
      clearTimeout(timer);
      const n = ++sequence;
      timer = setTimeout(async () => {
        try {
          const next = await buscarCampanhaPorCodigo(codigo);
          if (active && n === sequence && next?.id === id) update(previous => ({
            ...next, tokens: mergeTokenSnapshots(previous.tokens, next.tokens),
          }));
        } catch { if (active) setError('Falha ao sincronizar a campanha.'); }
      }, 90);
    });
    return () => { active = false; stop(); clearTimeout(timer); };
  }, [codigo, id, update]);

  const spawn = map.spawnPoints?.tokens || {};
  const tokens = (campaign.tokens || []).flatMap(token => {
    const state = obterEstadoToken3D(token, map.id);
    if (!state || state.removed || token.removido || (!master && (token.oculto || state.oculto)) ||
        !tokenIsInScene(state, id, cenaAtiva.id, map.id) || (state.mapId && state.mapId !== map.id) ||
        !visibleToPlayer(state, sheetId, master) || ![state.x, state.z].every(Number.isFinite)) return [];
    return [{ id: token.id, sheetId: token.ficha_id, name: state.name || token.nome || 'Token', x: state.x, z: state.z,
      y: (Number(spawn.y) || 0) + (Number(state.elevation) || 0) }];
  });
  const visible = new Set(tokens.map(t => t.sheetId).filter(Boolean));
  const entries = !master && (campaign.combateAtivo || campaign.investigacaoAtiva)
    ? initiativeOrder(campaign).filter(entry => entry.inimigo
      ? visible.has('inimigo:' + (entry.inimigo.inimigo_ref || entry.inimigo.id))
      : visible.has(entry.chave)) : [];
  const current = tokens.find(t => t.id === selected);
  function merge(token) {
    update(previous => ({ ...previous, tokens: [...previous.tokens.filter(t => t.id !== token.id),
      mergeTokenUpdate(previous.tokens.find(t => t.id === token.id), token)] }));
  }
  async function place(enemy) {
    const { token } = await placeEncounterToken3D(id, enemy, map.id, [Number(spawn.x) || 0, Number(spawn.z) || 0], 'light', cenaAtiva.id);
    merge(token);
    select(token.id);
  }
  async function move(event) {
    if (!master || !current || busy || !down.current || event.button !== 0 ||
        Math.hypot(event.clientX - down.current.x, event.clientY - down.current.y) > 5) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const point = onFloor(view, (event.clientX - rect.left) * view.width / rect.width,
      (event.clientY - rect.top) * view.height / rect.height);
    if (point.x < view.min[0] || point.x > view.max[0] || point.z < view.min[2] || point.z > view.max[2]) {
      setError('Ponto fora dos limites do mapa.'); return;
    }
    setBusy(true);
    setError('');
    try {
      const saved = await salvarEstadoToken3D(current.id, map.id, { x: point.x, z: point.z,
        elevation: point.y - (Number(spawn.y) || 0), origin: 'light', revision: Date.now() });
      if (saved) merge(saved);
    } catch { setError('Não foi possível salvar a posição.'); }
    finally { setBusy(false); }
  }
  return <main className="dt-light">
    <SessionBridge session={session} place={master && view ? place : null} />
    {!master && <PlayerInitiativeBar campaign={campaign} entries={entries} />}
    {!view || !url ? <div role="status">{stored?.version !== version || view ? 'Carregando vista…' :
      <><p>{stored.failed ? 'Armazenamento indisponível.' : 'Vista indisponível para esta versão do mapa neste navegador.'}</p>
        <button onClick={() => change('model')}>{master ? 'Abrir 3D para preparar a vista' : 'Abrir 3D'}</button></>}</div> :
      <FlatViewport ratio={view.width / view.height}>
        <div className="dt-image" onPointerDown={e => { down.current = { x: e.clientX, y: e.clientY }; }} onClick={move}>
          <img draggable={false} src={url} alt={map.nome || 'Mapa'} />
          {tokens.map(token => {
            const { u, v } = project(view, token);
            return <button className="dt-token" key={token.id} title={token.name} aria-label={token.name}
              disabled={!master || busy} aria-pressed={token === current}
              style={{ left: u / view.width * 100 + '%', top: v / view.height * 100 + '%' }}
              onClick={e => { e.stopPropagation(); select(token.id); }}>{token.name.slice(0, 2)}</button>;
          })}
        </div>
      </FlatViewport>}
    {view && <div className="dt-caption">{master ? current ? 'Posicionar ' + current.name + ' no piso · sem colisão' : 'Selecione um token para posicionar' : 'Vista de observação · mova na vista 3D'}</div>}
    {error && <p className="dt-warning" role="alert">{error}</p>}
  </main>;
}
