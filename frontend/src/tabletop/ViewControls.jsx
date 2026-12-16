import Icon from '@mdi/react';
import { mdiArrowLeft, mdiCubeOutline, mdiLayersTripleOutline, mdiGrid, mdiTune, mdiFullscreen, mdiFullscreenExit, mdiClose, mdiPlus, mdiShieldCrownOutline, mdiImageMultipleOutline } from '@mdi/js';
import React, { useEffect, useState } from 'react';
import { readView, saveView } from './mapViews';

export function useImage(blob) {
  const [image, setImage] = useState(null);
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setImage({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return image?.blob === blob ? image?.url : null;
}

function Studio({ source, captureRef, floor, choose, add, name, projection }) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const url = useImage(preview?.blob);
  async function generate(event) {
    event.preventDefault();
    const { mode, size, level, cut } = event.currentTarget.elements;
    setPreview(null);
    setError('');
    setBusy(true);
    try {
      if (!captureRef.current) throw new Error('Abra a câmera 3D e aguarde o carregamento do mapa.');
      const image = await captureRef.current({ mode: mode.value, size: Number(size.value),
        floor: level.valueAsNumber, cut: cut.value === '' ? null : cut.valueAsNumber });
      setPreview({ ...image, sourceVersion: source.version });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function approve() {
    setBusy(true);
    try {
      await saveView(source, { blob: preview.blob, view: preview.view });
      choose(preview.view.mode);
    } catch { setError('Não foi possível salvar. Confira o espaço disponível no navegador.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={generate} onChange={() => { setPreview(null); setError(''); }}>
    <p>Gere uma imagem do mapa 3D atual. Ajuste o corte para revelar o interior.</p>
    <fieldset disabled={busy}>
      <label>Projeção<select name="mode" defaultValue={projection}><option value="iso">2.5D isométrica</option><option value="top">2D superior</option></select></label>
      <label>Resolução<select name="size">{[1024, 2048, 4096].map(n => <option key={n} value={n}>{n} px</option>)}</select></label>
      <label>Altura do piso<input name="level" type="number" required step="any" defaultValue={floor} /></label>
      <label>Cortar acima de<input name="cut" type="number" step="any" placeholder="Sem corte" /></label>
      <button>{busy ? 'Processando…' : 'Gerar prévia'}</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    {preview && preview.sourceVersion === source.version && url && <div className="dt-preview">
      <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Prévia do mapa" onLoad={e => e.target.closest('.dt-preview').scrollIntoView?.({ block: 'nearest' })} /></a>
      <p>{preview.view.width} × {preview.view.height} · {Math.ceil(preview.blob.size / 1024)} KB · Clique para ampliar.</p>
      <p>Revise salas secretas e cortes. A imagem inteira ficará disponível às abas deste navegador e substituirá a vista anterior desta projeção.</p>
      <button className="dt-primary" type="button" disabled={busy} onClick={approve}>Usar como vista local</button>
      <button type="button" disabled={busy} onClick={() => {
        const iso = preview.view.mode === 'iso';
        const file = new File([preview.blob], preview.blob.type === 'image/png' ? 'mapa.png' : 'mapa.webp', { type: preview.blob.type });
        add({ file, iso, name: name + (iso ? ' · Isométrico' : ' · Superior') });
      }}>Criar mapa independente</button>
    </div>}
  </form>;
}

export default function ViewControls({ mode, change, map, source, master, captureRef, current, campaign,
  stage, add, open, setOpen, showMaps, native, setNative, allow3D, back }) {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [error, setError] = useState('');
  const [projection, setProjection] = useState('iso');
  useEffect(() => {
    const refresh = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', refresh);
    return () => document.removeEventListener('fullscreenchange', refresh);
  }, []);
  const active = map ? mode : current.isometric ? 'iso' : current.source === '2d' ? 'top' : '';
  const name = current.name || campaign.nome;
  const choices = [['top', '2D', mdiGrid], ['iso', '2.5D', mdiLayersTripleOutline], ['model', '3D', mdiCubeOutline]];
  function choose(key) { change(key); setOpen(false); }
  function convert() {
    stage.current?.prepare?.();
    setProjection('iso');
    setOpen(!open);
  }
  if (native) return <button className="dt-return" onClick={() => setNative(false)}>← Darkness Tabletop</button>;
  return <>
    <header className="dt-head">
      <div className="dt-identity">
        <a href={back} aria-label="Voltar"><Icon path={mdiArrowLeft} size={.8}/></a>
        <div><small>Darkness Tabletop</small><strong>{name}</strong></div>
      </div>
      <nav aria-label="Perspectivas" className="dt-switch">{choices.map(([key, label, icon]) =>
        <button type="button" key={key} aria-pressed={active === key}
          disabled={!map && (master ? active === key || (key === 'model' && !allow3D) : !allow3D)}
          title={map ? 'Minha vista · ' + label : master ? 'Mapas ' + label : 'Preferência para mapas 3D · ' + label}
          onClick={async () => {
            if (map && master && mode === 'model' && key !== 'model') {
              const activeStage = captureRef.current;
              const cached = await readView(source, key).catch(() => null);
              if (activeStage !== captureRef.current) return;
              if (cached) choose(key);
              else {
                stage.current?.prepare?.();
                setProjection(key);
                setOpen(true);
              }
            } else if (map) choose(key);
            else if (master) showMaps(key);
            else { choose(key); setError('Preferência para mapas 3D · ' + label); }
          }}><Icon path={icon} size={.81}/>{label}</button>)}</nav>
      <div className="dt-actions">
        {master && <button aria-label="Novo mapa" title="Adicionar mapa" onClick={() => add({ iso: false })}><Icon path={mdiPlus} size={.84}/><span>Novo mapa</span></button>}
        {master && map && mode === 'model' && <button className="dt-convert" aria-label="Converter 3D" aria-expanded={open} onClick={convert}><Icon path={mdiImageMultipleOutline} size={.8}/><span>Converter 3D</span></button>}
        {master && (!map || mode === 'model') && <button title="Escudo do mestre" aria-label="Escudo do mestre" onClick={() => stage.current?.shield?.()}><Icon path={mdiShieldCrownOutline} size={.9}/></button>}
        {(!map || mode === 'model') && <button title="Controles do palco original" aria-label="Controles do palco original" onClick={() => setNative(true)}><Icon path={mdiTune} size={.85}/></button>}
        {document.fullscreenEnabled && <button title="Tela cheia" aria-label="Tela cheia" onClick={async () => {
          try { if (fullscreen) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
          catch { setError('Tela cheia indisponível.'); }
        }}><Icon path={fullscreen ? mdiFullscreenExit : mdiFullscreen} size={.85}/></button>}
      </div>
      {error && <button className="dt-toast" onClick={() => setError('')}>{error} ×</button>}
    </header>
    {open && master && map && mode === 'model' && <aside className="dt-views" onKeyDown={e => {
      e.stopPropagation(); if (e.key === 'Escape') setOpen(false);
    }} onKeyUp={e => e.stopPropagation()}>
      <section>
        <header><h2>Converter mapa 3D</h2><button aria-label="Fechar conversor" onClick={() => setOpen(false)}><Icon path={mdiClose} size={.75}/></button></header>
        <Studio key={projection} source={source} captureRef={captureRef} floor={Number(map.spawnPoints?.tokens?.y) || 0}
          choose={choose} name={name} add={add} projection={projection} />
      </section>
    </aside>}
  </>;
}
