import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { buscarCampanhaPorCodigo } from '../services/mesaApi';
import { activeDestination, sceneCatalog } from './core/sceneCatalog';
import { preferredView, rememberView } from './entry';
import ViewControls from './ViewControls';
import { viewSource } from './mapViews';
import MapImport from './MapImport';
import SessionPanel from './SessionPanel';
import './DarknessTabletop.css';

const LightStage = lazy(() => import('./stages/LightStage'));
const Mesa = lazy(() => import('../pages/mesa'));
const Tabletop3D = lazy(() => import('../pages/Tabletop3D'));

export default function DarknessTabletop({ params, allow3D, initialPlayerSheet }) {
  const code = params.get('campanha');
  const master = params.get('papel') === 'mestre';
  const id = params.get('senha') || params.get('ficha');
  const sheetId = params.get('vinculo') || (params.get('sistema') === 'espiral' && id ? 'espiral:' + id.replace(/^espiral:/, '') : id);
  const [campaign, update] = useState(null);
  const [failure, setFailure] = useState('');
  const [retry, setRetry] = useState(0);
  const [characters, setCharacters] = useState({});
  const [tab, setTab] = useState('');
  const [filter, setFilter] = useState('');
  const [upload, add] = useState(null);
  const [studio, setStudio] = useState(false);
  const [native, setNative] = useState(false);
  const stage = useRef(null);
  const captureRef = useRef(null);
  const [mode, setMode] = useState(preferredView);
  function change(next) {
    setMode(next);
    rememberView(next);
  }
  useEffect(() => {
    let active = true;
    setFailure('');
    buscarCampanhaPorCodigo(code).then(data => {
      if (!active) return;
      if (!data?.id) setFailure('Campanha não encontrada.');
      else update(data);
    }).catch(() => { if (active) setFailure('Não foi possível carregar a campanha.'); });
    return () => { active = false; };
  }, [code, retry]);

  const { id: campaignId, cenas, mapas3D, cenaAtiva, modo, midiaAtivaId } = campaign || {};
  const catalog = useMemo(() => {
    const data = { id: campaignId, cenas, mapas3D, cenaAtiva, modo, midiaAtivaId };
    const current = activeDestination(data, { master, sheetId });
    const maps = master ? sceneCatalog(data, { master }).flatMap(scene => scene.entries
      .filter(entry => entry.kind === 'map' && !entry.issue && (allow3D || entry.source !== '3d'))
      .map(entry => ({ ...entry, sceneId: scene.id, sceneName: scene.name }))) : [];
    return { current, maps };
  }, [campaignId, cenas, mapas3D, cenaAtiva, modo, midiaAtivaId, master, sheetId, allow3D]);

  const model = allow3D && catalog.current.source === '3d'
    ? mapas3D?.find(item => item.id === catalog.current.modelId) : null;
  const mapKey = catalog.current.key;
  const source = useMemo(() => viewSource(model, mapKey), [model, mapKey]);
  if (failure) return <main className="dt-message"><p role="alert">{failure}</p>
    <button onClick={() => setRetry(n => n + 1)}>Tentar novamente</button></main>;
  if (!campaign) return <p className="dt-message" role="status">Abrindo Darkness Tabletop…</p>;
  if (campaign.sistema === 'ordem') return <Mesa />;
  const session = { campaign, update, stage, setCharacters, captureRef };
  const backParams = new URLSearchParams();
  for (const key of ['sistema', 'ficha', 'senha']) if (params.has(key)) backParams.set(key, params.get(key));
  const back = master ? '/?mestre=1' : '/?' + backParams;
  const tools = native && (!model || mode === 'model');
  function openTab(next, kind = '') {
    setStudio(false);
    setFilter(kind);
    setTab(next);
  }
  function openStudio(value) {
    setTab('');
    setStudio(value);
  }
  function startImport(initial) {
    openTab('');
    add(initial);
  }
  return <div className={tools ? 'dt-native' : 'dt-workspace'}>
    <Suspense fallback={<p className="dt-message" role="status">Carregando mapa…</p>}>
      {model && mode !== 'model' ? <LightStage key={catalog.current.key + mode} session={session} map={model}
        mode={mode} change={change} master={master} sheetId={sheetId} source={source} /> :
        model ? <Tabletop3D session={session} initialPlayerSheet={initialPlayerSheet} /> : <Mesa session={session} />}
    </Suspense>
    <ViewControls key={catalog.current.key} mode={mode} change={change} master={master} source={source}
      captureRef={captureRef} map={model} current={catalog.current} campaign={campaign} stage={stage} back={back}
      open={studio} setOpen={openStudio} add={startImport} allow3D={allow3D}
      native={tools} setNative={setNative} showMaps={kind => openTab('Mapas', kind)} />
    {master && !tools && <SessionPanel session={session} catalog={catalog} characters={characters}
      tab={tab} setTab={openTab} add={startImport} filter={filter} />}
    {master && upload && <MapImport session={session} initial={upload} allow3D={allow3D} close={() => add(null)}
      done={() => { add(null); openTab('Mapas'); }} />}
  </div>;
}
