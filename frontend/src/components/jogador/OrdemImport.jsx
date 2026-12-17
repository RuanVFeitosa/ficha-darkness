import React, { useState } from 'react';
import { fichaHref } from '../../services/jogadorApi';
import { urlApi } from '../../services/personagemApi';
import { writeLocalCampaign, removeLocalCampaign } from '../../services/localCampaignStorage';
import './OrdemImport.css';

function download(sheet) {
  const blob = new Blob([JSON.stringify(sheet, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = sheet.nome + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function OrdemImport({ codigo, onCreated, full, agents = [], onPortrait }) {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const [url, setUrl] = useState('');
  const sheet = created && !agents.some(agent => agent.id === created.id) ? null : preview?.sheet;
  const matches = sheet?.portrait ? agents.filter(agent => agent.nome === sheet.nome && !agent.foto) : [];

  async function choose(file, link) {
    if (!file && !link) return;
    setBusy(true);
    setPreview(null);
    setCreated(null);
    setError('');
    try {
      const { importOrdemFile, importOrdemData } = await import('../../services/ordemImport');
      if (file) {
        setUrl('');
        setPreview(await importOrdemFile(file));
        return;
      }
      const match = /^https:\/\/(?:www\.)?crisordemparanormal\.com\/agente\/([a-zA-Z0-9_-]{20})\/?(?:[?#].*)?$/.exec(link.trim());
      if (!match) throw new Error('Cole o link completo de um agente do CRIS.');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 75000);
      let response;
      try {
        response = await fetch(urlApi('/ordem/cris/' + match[1]), {
          method: 'POST', signal: controller.signal,
        });
      } catch {
        throw new Error('Não foi possível consultar o CRIS. Tente novamente em instantes.');
      } finally { clearTimeout(timer); }
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.sheet) throw new Error(result.error || 'Leitor do CRIS indisponível no servidor.');
      const converted = await importOrdemData(result.sheet);
      setPreview({ ...converted, warnings: [...converted.warnings, ...(result.warnings || [])] });
    } catch (e) {
      setError(e.message || 'Não foi possível converter a ficha.');
    } finally { setBusy(false); }
  }

  async function choosePortrait(file) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const { readPortraitFile } = await import('../../services/ordemImport');
      const portrait = await readPortraitFile(file);
      setPreview(current => ({ ...current, sheet: { ...current.sheet, portrait },
        warnings: current.warnings.filter(message => !message.startsWith('Não foi possível carregar o retrato')) }));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function restorePortrait(agent) {
    setBusy(true);
    setError('');
    try {
      await writeLocalCampaign('ordem:retrato:' + agent.id, sheet.portrait);
      onPortrait(agent.id, sheet.portrait);
      setCreated({ id: agent.id, restored: true });
    } catch {
      setError('Não foi possível salvar o retrato da ficha existente.');
    } finally { setBusy(false); }
  }

  async function save() {
    setBusy(true);
    setError('');
    const { portrait, ...data } = sheet;
    const agent = { ...data, jogadorOrigem: codigo };
    let storedPortrait = false;
    const portraitKey = 'ordem:retrato:' + agent.id;
    try {
      const { readOrdemSheets, writeOrdemSheets } = await import('../../services/ordemSheet');
      if (portrait && typeof indexedDB !== 'undefined') {
        await writeLocalCampaign(portraitKey, portrait);
        storedPortrait = true;
      } else if (portrait) agent.portrait = portrait;
      const saved = readOrdemSheets();
      if (!saved.some(item => item.id === agent.id)) await writeOrdemSheets([...saved, agent]);
    } catch (err) {
      if (storedPortrait) await removeLocalCampaign(portraitKey).catch(() => {});
      setError('Falha ao gravar a ficha. ' + (err.message || err.name));
      return;
    } finally { setBusy(false); }
    setCreated(agent);
    try { onCreated({ ...agent, portrait }); }
    catch { setError('Ficha salva. Recarregue a página para atualizar a lista.'); }
  }

  return <details className="pj-ordem-import">
    <summary>Importar ficha de Ordem Paranormal <small>CRIS · JSON · .esheet</small></summary>
    <div>
      <form className="pj-cris-link" onSubmit={event => { event.preventDefault(); choose(null, url); }}>
        <label>Link público do C.R.I.S.
          <input type="url" required value={url} disabled={busy} placeholder="https://crisordemparanormal.com/agente/…"
            onChange={event => { setUrl(event.target.value); setPreview(null); setCreated(null); setError(''); }} />
        </label>
        <button type="submit" disabled={busy || !url.trim()}>Buscar ficha</button>
      </form>
      <p>Escolha um JSON ou o arquivo original da Mini Kraken (até 20 MB). A nova ficha ficará salva neste navegador.</p>
      <input aria-label="Arquivo de ficha de Ordem" type="file" accept=".json,.esheet" disabled={busy}
        onClick={event => { event.currentTarget.value = ''; }}
        onChange={event => choose(event.target.files[0])} />
      {busy && <p role="status">Processando ficha…</p>}
      {error && <p role="alert">{error}</p>}
      {sheet && <>
        <header>
          {sheet.portrait && <img src={sheet.portrait} alt={'Retrato de ' + sheet.nome} />}
          <div><strong>{sheet.nome}</strong>
            <p>{[sheet.classe, sheet.origem, sheet.trilha, 'NEX ' + sheet.nex + '%'].filter(Boolean).join(' · ')}</p>
            <p>{Object.entries(sheet.attributes).map(([k,v]) => k + ' ' + v).join(' · ')}</p>
            <p>{Object.entries(sheet.resources).map(([k,v]) => k.toUpperCase() + ' ' + v.current + '/' + v.max).join(' · ')}</p>
          </div>
        </header>
        {!created && !sheet.portrait && <label>Adicionar retrato (opcional)
          <input type="file" accept="image/webp,image/png,image/jpeg,image/avif,image/gif"
            disabled={busy} onChange={event => choosePortrait(event.target.files[0])} />
        </label>}
        <p>{Object.values(sheet.skills).filter(s => s.rank).length} perícias treinadas · {sheet.abilities.length} habilidades · {sheet.inventory.length} itens · {sheet.rituals.length} rituais</p>
        {preview.warnings.map(message => <p key={message}>{message}</p>)}
        {full && !created && <p>Limite de personagens atingido. Você ainda pode baixar o JSON.</p>}
        <footer>
          {!created && matches.length === 1 && <button type="button" disabled={busy}
            onClick={() => restorePortrait(matches[0])}>Aplicar só o retrato à ficha existente</button>}
          {created ? <span role="status">{created.restored ? 'Retrato atualizado.' : 'Ficha adicionada.'} <a href={fichaHref({ sistema: 'ordem', id: created.id, jogadorOrigem: codigo })}>Abrir ficha</a></span>
            : <button type="button" disabled={busy || full} onClick={save}>Adicionar à minha lista</button>}
          <button type="button" onClick={() => download(sheet)}>Baixar JSON</button>
          <button type="button" disabled={busy} onClick={() => { setPreview(null); setError(''); }}>{created ? 'Concluir' : 'Cancelar'}</button>
        </footer>
      </>}
    </div>
  </details>;
}
