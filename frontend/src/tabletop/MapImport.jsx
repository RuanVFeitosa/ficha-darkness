import React, { useState } from 'react';
import Icon from '@mdi/react';
import { mdiUploadOutline, mdiClose, mdiCubeOutline } from '@mdi/js';
import { enviarImagemCena, salvarCena, validarArquivoImagem, buscarCampanhaPorCodigo } from '../services/mesaApi';
import { useImage } from './ViewControls';

import { gridStyle } from './core/imageGrid';
export async function addMap(campaign, file, name, grid, showGrid) {
  const url = await enviarImagemCena(campaign.id, file, 'mapa');
  if (!url || url.startsWith('data:')) throw new Error('Armazenamento de mapas indisponível.');
  const media = { id: crypto.randomUUID(), nome: name, url, larguraGrade: grid.columns,
    alturaGrade: grid.rows, exibirGrade: showGrid, tabletopGrid: grid };
  await salvarCena(campaign.id, { nome: name, ordem: campaign.cenas.length, mapasBatalha: [media],
    imagensCena: [], visualizarTodos: true, larguraGrade: grid.columns, alturaGrade: grid.rows });
  return media.id;
}

export default function MapImport({ session, initial, close, done, allow3D }) {
  const { campaign, update } = session;
  const [file, setFile] = useState(initial.file);
  const [name, setName] = useState(initial.name || '');
  const [diamond, setDiamond] = useState(initial.iso);
  const [columns, setColumns] = useState(16);
  const [rows, setRows] = useState(null);
  const [aspect, setAspect] = useState(1);
  const rowCount = rows ?? Math.min(200, Math.max(2, Math.round(columns * aspect * (diamond ? Math.sqrt(3) : 1))));
  const [offsetX, setX] = useState(0);
  const [offsetY, setY] = useState(0);
  const [show, setShow] = useState(!initial.file);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const url = useImage(file);
  const grid = { diamond, columns: Number(columns), rows: Number(rowCount), offsetX, offsetY };
  function pick(event) {
    const image = event.target.files[0];
    if (!image) return;
    setReady(false);
    setError('');
    setFile(null);
    try {
      validarArquivoImagem(image, 'mapa');
      if (!/^image\/(png|jpeg|webp|avif)$/.test(image.type)) throw new Error('Escolha uma imagem PNG, JPEG, WebP ou AVIF.');
      setName(image.name.replace(/\.[^.]+$/, ''));
      setFile(image);
    } catch (e) { setError(e.message); }
  }
  async function submit(event) {
    event.preventDefault();
    if (busy || !ready || !name.trim()) return;
    setBusy(true);
    setError('');
    let id = saved;
    try {
      if (!id) {
        id = await addMap(campaign, file, name.trim(), grid, show);
        setSaved(id);
      }
      const fresh = await buscarCampanhaPorCodigo(campaign.codigo);
      if (fresh?.id !== campaign.id || !fresh.cenas.some(s => s.mapasBatalha?.some(m => m.id === id))) throw new Error();
      update(previous => ({ ...previous, cenas: fresh.cenas }));
      done();
    } catch (e) {
      setError(id ? 'Mapa salvo. Atualize a biblioteca para vê-lo.' : e.message || 'Não foi possível adicionar o mapa.');
    } finally { setBusy(false); }
  }
  return <div className="dt-scrim" onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape' && !busy) close(); }} onKeyUp={e => e.stopPropagation()}>
    <form className="dt-import" role="dialog" aria-modal="true" aria-label="Adicionar mapa" onSubmit={submit}>
      <header><div><small>Biblioteca da campanha</small><h2>{initial.file ? 'Criar mapa da captura' : 'Adicionar mapa'}</h2></div>
        <button type="button" aria-label="Fechar" disabled={busy} onClick={close}><Icon path={mdiClose} size={.8}/></button></header>
      <fieldset disabled={busy || !!saved}>
        <div className="dt-types">{['2D · Planta', '2.5D · Isométrico'].map((label, i) =>
          <button type="button" key={label} aria-pressed={diamond === Boolean(i)} onClick={() => { setDiamond(Boolean(i)); setRows(null); }}>{label}</button>)}</div>
        <label className="dt-drop">
          {url ? <span><img src={url} alt="Prévia da imagem" onLoad={e => {
              if (e.target.naturalWidth) setAspect(e.target.naturalHeight / e.target.naturalWidth);
              setReady(true);
            }} onError={() => { setReady(false); setError('Imagem inválida. Escolha outro arquivo.'); }}/>
            {show && grid.columns >= 2 && grid.rows >= 2 && <i style={gridStyle(grid)}/>}</span> :
            <><Icon path={mdiUploadOutline} size={1.3}/><strong>Escolher imagem</strong><small>PNG · JPEG · WebP · AVIF</small></>}
          <input aria-label="Arquivo do mapa" type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={pick}/>
        </label>
        <label>Nome do mapa<input required value={name} onChange={e => setName(e.target.value)} maxLength={100}/></label>
        <div className="dt-fields">
          <label>Colunas<input required type="number" min="2" max="200" value={columns} onChange={e => setColumns(e.target.value)}/></label>
          <label>Linhas<input required type="number" min="2" max="200" value={rowCount} onChange={e => setRows(e.target.value)}/></label>
          <label><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)}/> Grade</label>
        </div>
        {show && <div className="dt-fields">{[['X', offsetX, setX], ['Y', offsetY, setY]].map(([axis, value, set]) =>
          <label key={axis}>Ajuste {axis}<input type="range" min="0" max="100" value={value} onChange={e => set(Number(e.target.value))}/></label>)}</div>}
      </fieldset>
      <p>Cria uma nova cena visível para a campanha. A apresentação atual continua aberta. Os tokens ficam no plano da imagem.</p>
      {error && <p role="alert">{error}</p>}
      <button className="dt-primary" disabled={!ready || busy || !name.trim()}>{busy ? 'Salvando…' : saved ? 'Atualizar biblioteca' : 'Salvar na biblioteca'}</button>
      {allow3D && !initial.file && !busy && <a href={'/?' + new URLSearchParams({ criarMapa3d: '1', campanha: campaign.codigo })}><Icon path={mdiCubeOutline} size={.7}/> Importar GLB no editor 3D ↗</a>}
    </form>
  </div>;
}
