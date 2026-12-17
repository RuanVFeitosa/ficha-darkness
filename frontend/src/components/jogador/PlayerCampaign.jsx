import React, { useEffect, useState } from 'react';
import PlayerLobby, { LinkCharacter, lobbyPortrait } from './PlayerLobby';
import { confirmarDialogo } from '../ui/DialogoGlobal';
import { fichaHref, fichaKey } from '../../services/jogadorApi';
import { buscarCampanhaPorCodigo, membrosLobby, desvincularFicha, resolverCapaCampanha, vincularFicha } from '../../services/mesaApi';
import { iniciarPollingVisivel, SYNC_INTERVALS } from '../../services/syncPolicy';
import { campaignSystem, sheetSystem, systemLabel } from '../../utils/campaignSystem';
import '../../styles/PlayerCampaign.css';

export const campaignMemberId = sheet => {
  const system = sheetSystem(sheet);
  return system === 'absoluto' ? sheet.id : `${system}:${sheet.id}`;
};

export const playerTabletopHref = (code, system, member) =>
  `/?${new URLSearchParams({ campanha: code, sistema: system, papel: 'jogador', vinculo: member })}`;

export function CampaignCards({ campaigns, count, onJoin, busy, onOpen, selectedCode, children }) {
  return <section aria-label="Minhas campanhas" className="pj-campaigns pj-campaign-list">
    <header className="pj-campaign-list-header">
      <h2>Minhas campanhas <small>{count} / 6</small></h2>
      <form className="pj-campaign-code" onSubmit={onJoin}>
        <label>Código da campanha<input name="codigoCampanha" required maxLength={24} autoComplete="off" /></label>
        <button type="submit" disabled={busy}>Entrar na campanha</button>
      </form>
    </header>
    {!campaigns.length && <p>{busy ? 'Carregando campanhas…' : 'Você ainda não tem campanhas disponíveis.'}</p>}
    {children ? campaigns.length > 1 && <div className="pl-switch" role="group" aria-label="Selecionar campanha">
      {campaigns.map(campaign => <button type="button" key={campaign.id}
        aria-pressed={selectedCode === campaign.codigo} onClick={() => onOpen(campaign.codigo)}>
        {campaign.nome}
      </button>)}
    </div> : <div className="pj-campaign-grid">
      {campaigns.map(campaign => <article key={campaign.id} className="pj-campaign-card">
        {campaign.capa_url && <img src={campaign.capa_url} alt="" />}
        <div>
          <small>{systemLabel(campaignSystem(campaign))} · {campaign.membros?.length ?? 0} personagens</small>
          <h3>{campaign.nome}</h3>
          <button type="button" aria-expanded={selectedCode === campaign.codigo}
            onClick={() => onOpen(selectedCode === campaign.codigo ? null : campaign.codigo)}>Acessar campanha</button>
        </div>
      </article>)}
    </div>}
    {children}
  </section>;
}

export default function PlayerCampaign({ code, invite, enrolled, sheets, playerCode, playerName, onOpen, onBack, onLeave, onRoster }) {
  const [campaign, setCampaign] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    buscarCampanhaPorCodigo(code).then(result => result && resolverCapaCampanha(result)).then(result => {
      if (!active) return;
      if (result) setCampaign(result);
      else setError('Campanha não encontrada.');
    }).catch(() => { if (active) setError('Não foi possível carregar a campanha.'); });
    return () => { active = false; };
  }, [code]);

  const system = campaignSystem(campaign);
  const compatible = sheets.filter(sheet => sheetSystem(sheet) === system);
  const members = campaign?.membros;
  const roster = members || [];
  const ownSheets = new Map(compatible.map(sheet => [String(campaignMemberId(sheet)), sheet]));
  const linked = roster.filter(member => ownSheets.has(String(member.ficha_id)));
  const available = compatible.filter(sheet => !roster.some(member => String(member.ficha_id) === String(campaignMemberId(sheet))));
  const canView = enrolled || linked.length > 0;
  const campaignId = campaign?.id;
  useEffect(() => {
    if (!campaignId || invite || !canView || busy || String(campaignId).startsWith('demo')) return;
    let active = true;
    let pending = false;
    const stop = iniciarPollingVisivel(async () => {
      if (pending) return;
      pending = true;
      try {
        const roster = await membrosLobby(campaignId, members);
        if (active && roster) setCampaign(current => ({ ...current, membros: roster }));
      } catch {
        // Mantenha a última lista durante uma interrupção da conexão.
      } finally { pending = false; }
    }, SYNC_INTERVALS.mesaPersonagens);
    return () => { active = false; stop(); };
  }, [campaignId, invite, canView, busy, members]);

  async function accept(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const selected = form.get('ficha');
    const sheet = compatible.find(item => fichaKey(item) === selected);
    if (!sheet) return;
    setBusy(true);
    setError('');
    try {
      const nickname = String(form.get('apelido') || '').trim();
      const photo = form.has('retrato') && await lobbyPortrait(sheet.foto);
      const member = await vincularFicha(campaign.id, campaignMemberId(sheet), {
        nome: sheet.nome, ...(nickname && { lobby_jogador: nickname }), ...(photo && { lobby_retrato: photo }),
      });
      if (invite) onOpen(campaign.codigo);
      else updateMembers([...roster.filter(item => item.ficha_id !== member.ficha_id), member]);
      return true;
    } catch (failure) {
      setError(failure.message || 'Não foi possível entrar na campanha.');
    } finally {
      setBusy(false);
    }
  }

  function updateMembers(next) {
    setCampaign({ ...campaign, membros: next });
    onRoster?.(campaign.id, next);
  }

  async function remove(items, leave = false) {
    if (busy) return;
    const message = leave
      ? 'Sair desta campanha e desvincular todos os seus personagens? Suas fichas continuarão no perfil.'
      : 'Desvincular ' + items[0].nome + ' da campanha? A ficha continuará no seu perfil.';
    if (!await confirmarDialogo(message + ' Os tokens e as chaves dos vínculos removidos serão apagados.', {
      titulo: leave ? 'Sair da campanha' : 'Desvincular ficha', confirmarTexto: leave ? 'Sair' : 'Desvincular', cancelarTexto: 'Cancelar',
    })) return;
    setBusy(true);
    setError('');
    let remaining = roster;
    try {
      for (const item of items) {
        await desvincularFicha(campaign.id, item.ficha_id);
        sessionStorage.removeItem(['lobby', campaign.id, playerCode, item.id].join(':'));
        remaining = remaining.filter(other => other.id !== item.id);
        updateMembers(remaining);
      }
      if (leave) await onLeave(campaign);
      else if (!enrolled && !linked.some(item => remaining.includes(item))) onBack();
    } catch (failure) {
      setError(failure.message || 'Não foi possível concluir a saída.');
    } finally { setBusy(false); }
  }

  if (campaign && !invite && canView) return <PlayerLobby campaign={campaign} ownSheets={ownSheets} linked={linked}
    available={available} playerCode={playerCode} playerName={playerName} accept={accept} busy={busy} error={error}
    onBack={onBack} onLeave={onLeave && (() => remove(linked, true))} onRemove={member => remove([member])} tabletopHref={playerTabletopHref} />;

  return <section className="pj-campaigns pj-campaign-view" aria-label={invite ? 'Convite de campanha' : 'Campanha'}>
    <button type="button" onClick={onBack}>← Minhas campanhas</button>
    {error && <p role="alert">{error}</p>}
    {!campaign && !error && <p role="status">Abrindo campanha…</p>}
    {campaign && <div className="pj-campaign-hero">
      {campaign.capa_url && <img src={campaign.capa_url} alt="" />}
      <div>
        <small>{systemLabel(system)}</small><h2>{campaign.nome}</h2>
        {invite ? <>
          <p>Deseja entrar nesta campanha?</p>
          {linked.length ? <button type="button" onClick={() => onOpen(campaign.codigo)}>Acessar campanha</button>
            : <LinkCharacter invite available={available} accept={accept} busy={busy} playerName={playerName} system={system} />}
        </> : <p>Use o código na aba Campanhas para entrar.</p>}
      </div>
    </div>}
  </section>;
}
