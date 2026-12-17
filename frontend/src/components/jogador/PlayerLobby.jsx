import React, { useState } from 'react';
import Icon from '@mdi/react';
import { mdiArrowLeft, mdiAccountPlusOutline, mdiLinkVariant, mdiDiceD20Outline, mdiExitToApp, mdiCogOutline } from '@mdi/js';
import CampaignLobby from '../campanha/CampaignLobby';
import { fichaHref, fichaKey } from '../../services/jogadorApi';
import { campaignSystem, systemLabel } from '../../utils/campaignSystem';
import '../../styles/PlayerLobby.css';

export async function lobbyPortrait(src) {
  if (!src) return null;
  try {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 144;
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    const context = canvas.getContext('2d');
    context.fillStyle = '#222127';
    context.fillRect(0, 0, 144, 144);
    context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2, size, size, 0, 0, 144, 144);
    for (const quality of [0.79, 0.56, 0.36]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= 16000) return data;
    }
  } catch { /* Retratos externos podem bloquear o recorte. */ }
  return null;
}

export function LinkCharacter({ available, accept, busy, playerName, invite, system }) {
  const [choice, setChoice] = useState('');
  const sheet = available.find(item => fichaKey(item) === choice) || available[0];
  if (!sheet) return <p>Crie ou vincule uma ficha de {systemLabel(system)} no perfil para entrar.</p>;
  return <form className="pl-link" onSubmit={accept}>
    <label>Personagem<select name="ficha" value={fichaKey(sheet)} onChange={e => setChoice(e.target.value)} required>
      {available.map(item => <option key={fichaKey(item)} value={fichaKey(item)}>{item.nome}</option>)}
    </select></label>
    <label>Nome público no lobby<input name="apelido" maxLength={60} placeholder="Opcional" defaultValue={playerName || ''} /></label>
    {sheet.foto && <label className="pl-check"><input type="checkbox" name="retrato" /> Mostrar retrato no lobby</label>}
    <button disabled={busy}>{busy ? 'Vinculando…' : invite ? 'Entrar na campanha' : 'Adicionar ao lobby'}</button>
  </form>;
}

function Portrait({ src, name }) {
  const [failed, setFailed] = useState(null);
  if (src && src !== failed) return <img src={src} loading="lazy" alt="" onError={() => setFailed(src)} />;
  return <span className="pl-initials" aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span>;
}

export default function PlayerLobby({ campaign, linked, ownSheets, playerCode, playerName, available, accept, busy,
  onBack, onLeave, onRemove, tabletopHref, error }) {
  const [tab, setTab] = useState('roster');
  const [panel, setPanel] = useState('');
  const [active, setActive] = useState('');
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(null);
  const system = campaignSystem(campaign);
  const ordem = system === 'ordem';
  const members = campaign.membros || [];
  const current = linked.find(m => m.id === active) || linked[0];
  const invite = new URL('/', window.location.origin);
  invite.searchParams.set('conviteCampanha', campaign.codigo);
  const intro = campaign.lobby_sinopse ?? (campaign.descricao || campaign.sinopse);
  const players = new Map();
  const cards = members.map(member => {
    const sheet = ownSheets.get(String(member.ficha_id));
    const name = sheet?.nome || member.nome || 'Personagem';
    const player = member.lobby_jogador || (sheet && (playerName || 'Você'));
    const token = campaign.tokens?.find(item => item.ficha_id === member.ficha_id && !item.oculto && item.visivel !== false);
    const photo = sheet?.foto || member.lobby_retrato || token?.imagem_url;
    const key = sheet ? 'self' : player ? 'name:' + player : 'member:' + member.id;
    if (!players.has(key)) players.set(key, { name: player || 'Jogador não informado', characters: [], photo });
    players.get(key).characters.push(name);
    return { sheet, name, member, photo, player };
  });

  return <section className="pl-view" aria-label="Lobby da campanha" data-system={system}>
    <div className="pl-shell">
      <nav className="pl-actions" aria-label={ordem ? 'Ações da campanha' : 'Áreas do jogador'}>
        <button type="button" className="pl-back" onClick={onBack} disabled={busy}><Icon path={mdiArrowLeft} size={0.8}/>Minhas campanhas</button>
        {current && <a className="pl-primary" href={tabletopHref(campaign.codigo, system, String(current.ficha_id))}>
          <Icon path={mdiDiceD20Outline} size={0.8}/>Entrar no Tabletop</a>}
        {onLeave && <button type="button" onClick={onLeave} disabled={busy}><Icon path={mdiExitToApp} size={0.75}/>Sair da campanha</button>}
        <button type="button" aria-expanded={panel === 'add'} onClick={() => setPanel(panel === 'add' ? '' : 'add')}>
          <Icon path={mdiAccountPlusOutline} size={0.8}/>{ordem ? 'Adicionar agentes' : 'Adicionar personagens'}</button>
        <button type="button" aria-expanded={panel === 'invite'} onClick={async () => {
          setPanel(panel === 'invite' ? '' : 'invite');
          if (panel === 'invite') return;
          try { await navigator.clipboard.writeText(invite.href); setCopied(true); }
          catch { setCopied(false); }
        }}><Icon path={mdiLinkVariant} size={0.8}/>Convidar jogadores</button>
      </nav>
      {error && <p role="alert">{error}</p>}
      {panel === 'invite' && <label className="pl-share">{copied ? 'Convite copiado' : 'Copie o link de convite'}
        <input readOnly value={invite.href} onFocus={event => event.target.select()} /></label>}
      {panel === 'add' && (available.length ? <LinkCharacter available={available} accept={async event => {
        if (await accept(event)) { setPanel(''); setTab('roster'); }
      }} busy={busy} playerName={playerName} system={system} /> : <p>{linked.length ? 'Todas as suas fichas compatíveis já estão no lobby.' : 'Crie uma ficha de ' + systemLabel(system) + ' no perfil para jogar.'}</p>)}
      <div className="pl-heading">
        <h1>{campaign.nome}</h1>
        {linked.length > 1 && <label>Entrar na mesa como<select value={current.id} onChange={e => setActive(e.target.value)}>
          {linked.map(m => <option value={m.id} key={m.id}>{m.nome}</option>)}
        </select></label>}
      </div>
      <div className="pl-intro">
        {campaign.capa_url ? <img src={campaign.capa_url} alt={'Capa de ' + campaign.nome} /> :
          <div className="pl-cover"><img src={ordem ? '/logo-ordem-paranormal.png' : '/simbolo-darkness.png'} alt={systemLabel(system)} /></div>}
        <div className="pl-synopsis" tabIndex={0} aria-label="Sinopse">
          {intro || <><strong>{systemLabel(system)}</strong><p>O mestre ainda não publicou a sinopse desta campanha.</p></>}
        </div>
      </div>
      <div className="pl-tabs" role="group" aria-label="Conteúdo da campanha">
        {[['roster', ordem ? 'Agentes' : 'Personagens'], ['players', 'Jogadores'], ['library', 'Biblioteca']].map(([id, label]) =>
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab === 'roster' && <>
        <h2 className="pl-reader">Personagens da campanha</h2>
        {!members.length && <p>Nenhum personagem na campanha. Adicione uma ficha ou convide outros jogadores.</p>}
        <div className="pl-grid">{cards.map(({ member, name, player, photo, sheet }) => {
          const href = sheet && fichaHref({ ...sheet, jogadorOrigem: playerCode });
          const date = new Date(member.criado_em);
          return <article className="pl-card" key={member.id || member.ficha_id}>
            <Portrait src={photo} name={name} />
            <div className="pl-details">
              <h3 title={name}>{name}</h3>
              <span>{sheet?.detalhe || sheet?.dados?.classe || player || (ordem ? 'Agente' : 'Personagem')}</span>
              {member.criado_em && !Number.isNaN(date.getTime()) && <small>Registro em {date.toLocaleDateString('pt-BR', { dateStyle: 'short' })}</small>}
              {sheet && <>
                <button type="button" className="pl-settings" aria-label={'Opções de ' + name} aria-expanded={editing === member.id}
                  onClick={() => setEditing(editing === member.id ? null : member.id)}><Icon path={mdiCogOutline} size={0.75}/></button>
                {editing === member.id ? <button type="button" disabled={busy} className="pl-remove" onClick={() => onRemove(member)}>Desvincular ficha</button> :
                  <a href={ordem ? href + '&mesa=' + encodeURIComponent(campaign.codigo) : href}>Acessar ficha</a>}
              </>}
            </div>
          </article>;
        })}</div>
      </>}
      {tab === 'players' && <div className="pl-grid">
        {!players.size && <p>Ainda não há jogadores com fichas vinculadas.</p>}
        {[...players].map(([key, player]) => <article className="pl-card" key={key}>
          <Portrait src={player.photo} name={player.name} />
          <div className="pl-details"><h3>{player.name}</h3><p>{player.characters.join(' · ')}</p></div>
        </article>)}
      </div>}
      {tab === 'library' && (linked.length ? <CampaignLobby campaign={campaign} linked={linked} playerCode={playerCode} /> :
        <p>Vincule um personagem e peça a chave ao mestre para consultar suplementos e homebrews.</p>)}
    </div>
  </section>;
}
