import React, { useEffect, useState } from 'react';
import Icon from '@mdi/react';
import { mdiAccountGroupOutline, mdiBookLockOutline, mdiChevronDown, mdiContentCopy,
  mdiFileUploadOutline, mdiMagnify, mdiPlus, mdiRefresh, mdiTextBoxOutline } from '@mdi/js';
import { gerenciarLobby, listarUsuarios } from '../../services/masterAccounts';
import { urlApi } from '../../services/personagemApi';
import { iniciarPollingVisivel, SYNC_INTERVALS } from '../../services/syncPolicy';
import '../../styles/CampaignLobby.css';
import { categories, expandImported } from '../../services/materialParser';
import MaterialImport from './MaterialImport';
import MaterialCard, { displayCategory } from './MaterialCard';
import '../../styles/LobbyLayout.css';

const searchable = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function InviteCode({ code }) {
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 3000);
    return () => clearTimeout(timer);
  }, [status]);
  return <div className="lobby-code">
    Código de convite <b>{code}</b>
    <button type="button" aria-label="Copiar código de convite" title="Copiar código de convite" onClick={async () => {
      try { await navigator.clipboard.writeText(String(code)); setStatus('Copiado'); }
      catch { setStatus('Selecione e copie o código'); }
    }}><Icon path={mdiContentCopy} size={.68} /></button>
    <output>{status}</output>
  </div>;
}

async function consultar(payload) {
  const response = await fetch(urlApi('/lobby'), {
    method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Acesso indisponível.'), { status: response.status });
  return data;
}

function Materials({ items: source, edit, remove, split, roll, result }) {
  const items = React.useMemo(() => source.flatMap(expandImported).map(item =>
    ({ ...item, categoria: displayCategory(item) })), [source]);
  const [filter, setFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const available = categories.filter(c => items.some(item => item.categoria === c));
  const category = available.includes(categoryFilter) ? categoryFilter : '';
  const query = searchable(search.trim());
  const visible = items.filter(item => (!filter || item.tipo === filter) && (!category || item.categoria === category) &&
    searchable([item.titulo,item.fonte,item.categoria].join(' ')).includes(query));
  return <>
    <div className="lobby-tools">
    <div className="lobby-types">
      {['', 'Suplemento', 'Homebrew'].map(type => <button type="button" key={type}
        aria-pressed={filter === type} onClick={() => setFilter(type)}>{type ? type + 's' : 'Todos'} <b>{type ? items.filter(item => item.tipo === type).length : items.length}</b></button>)}
    </div>
    <div className="lobby-search"><Icon path={mdiMagnify} size={.8} />
      <input type="search" aria-label="Buscar na biblioteca" placeholder="Buscar material ou arquivo" value={search} onChange={e => setSearch(e.target.value)} />
    </div>
    <select aria-label="Filtrar por categoria" value={category} onChange={e => setCategoryFilter(e.target.value)}>
      <option value="">Todas as categorias</option>
      {available.map(c => <option key={c}>{c}</option>)}
    </select>
    </div>
    {!visible.length && <div className="lobby-row"><p>{items.length ? 'Nenhum material encontrado.' : 'Nenhum material publicado ainda.'}</p>
      {!!items.length && <button type="button" onClick={() => { setSearch(''); setFilter(''); setCategoryFilter(''); }}>Limpar filtros</button>}
    </div>}
    {categories.map(category => {
      const group = visible.filter(item => (item.categoria || 'Outros') === category);
      return group.length ? <details open className="lobby-group" key={category}>
      <summary><Icon path={mdiChevronDown} size={.8} /><strong>{category} · {group.length}</strong></summary>
      <div className="lib-grid" data-group={category}>
      {group.map(item => <MaterialCard key={item.id} item={item} category={category} manage={!!edit}>
      <div className="lobby-row">
        {edit && item.original && <>
          <button type="button" onClick={() => split(item)}>Salvar {item.parts.length} cards separados</button>
          <button type="button" onClick={() => edit(item.original)}>Editar original</button>
          <button type="button" onClick={() => remove(item.original)}>Excluir conjunto</button>
        </>}
        {edit && !item.original && <>
          {item.dados && <strong>{item.dados}</strong>}
          <button type="button" onClick={() => edit(item)}>Editar</button>
          <button type="button" onClick={() => remove(item)}>Excluir</button>
        </>}
        {roll && item.dados && <button type="button" onClick={() => roll(item)}>Rolar {item.dados}</button>}
        {result?.id === item.id && <output>Total {result.total} · Faces {result.faces.join(', ')}</output>}
      </div>
      </MaterialCard>)}</div></details> : null;
    })}
  </>;
}

function PlayerLibrary({ campaign, member, playerCode }) {
  const storage = ['lobby', campaign.id, playerCode, member.id].join(':');
  const [key, setKey] = useState(() => sessionStorage.getItem(storage));
  const [items, setItems] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!key) return;
    let active = true;
    setBusy(true);
    consultar({ campanha: campaign.id, membro: member.id, chave: key, acao: 'listar' }).then(data => {
      if (!active) return;
      sessionStorage.setItem(storage, key);
      setItems(data.materiais);
      setError('');
    }).catch(err => {
      if (!active) return;
      if (err.status === 403) sessionStorage.removeItem(storage);
      setItems(null);
      if (err.status === 403) setKey(null);
      setError(err.message);
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [campaign.id, member.id, storage, key, revision]);

  useEffect(() => {
    if (!key || !items) return;
    let active = true;
    // Revalide a chave sem baixar todos os textos a cada intervalo.
    const stop = iniciarPollingVisivel(async () => {
      try {
        await consultar({ campanha: campaign.id, membro: member.id, chave: key, acao: 'validar' });
      } catch (err) {
        if (!active) return;
        setItems(null);
        setError(err.message);
        if (err.status === 403) {
          sessionStorage.removeItem(storage);
          setKey(null);
        }
      }
    }, SYNC_INTERVALS.dashboardFicha);
    return () => { active = false; stop(); };
  }, [key, items, campaign.id, member.id, storage]);

  async function roll(item) {
    setBusy(true);
    try {
      const data = await consultar({ campanha: campaign.id, membro: member.id, chave: key, acao: 'rolar', id: item.id });
      setResult({ ...data, id: item.id });
    } catch (err) {
      setError(err.message);
      setItems(null);
      setRevision(n => n + 1);
    } finally { setBusy(false); }
  }

  return <fieldset disabled={busy}>
    {error && <p role="alert">{error}</p>}
    {!key ? <form onSubmit={event => {
      event.preventDefault();
      setKey(event.currentTarget.elements.chave.value.trim());
    }}>
      <label>Chave privada de {member.nome}<input name="chave" type="password" autoComplete="off" required maxLength={36} /></label>
      <div className="lobby-row"><button>Abrir biblioteca</button><span>Peça a chave deste personagem ao mestre.</span></div>
    </form> : <>
      <div className="lobby-row">
        <button type="button" onClick={() => setRevision(n => n + 1)}>Atualizar</button>
        <button type="button" onClick={() => {
          sessionStorage.removeItem(storage);
          setKey(null);
          setItems(null);
          setResult(null);
        }}>Fechar e esquecer chave</button>
      </div>
      {items && <Materials items={items} roll={roll} result={result} />}
    </>}
    {busy && <p role="status">Consultando a campanha…</p>}
  </fieldset>;
}

function MasterLibrary({ campaign }) {
  const [importing, setImporting] = useState(false);
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [masters, setMasters] = useState(null);
  const [issued, setIssued] = useState(null);
  const [editingIntro, setEditingIntro] = useState(false);
  const members = campaign.membros || [];

  useEffect(() => {
    let active = true;
    gerenciarLobby({ campanha: campaign.id, acao: 'listar' })
      .then(value => { if (active) setData(value); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [campaign.id]);

  async function run(acao, params = {}) {
    setBusy(true);
    setError('');
    try {
      const value = await gerenciarLobby({ campanha: campaign.id, acao, ...params });
      setData(value);
      setIssued(value.novaChave ? params.membro : null);
      if (acao === 'salvar' || acao === 'excluir') setDraft(null);
      if (acao === 'sinopse') setEditingIntro(false);
      return value;
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function splitMaterial({ original, parts }) {
    if (!window.confirm('Substituir “'+original.titulo+'” por '+parts.length+' cards independentes nesta campanha?')) return;
    const saved = await run('importar', { itens: parts });
    if (!saved) return;
    const complete = parts.every(part => saved.materiais.some(row => row.id !== original.id &&
      row.titulo === part.titulo && row.texto === part.texto && row.categoria === part.categoria && row.tipo === part.tipo));
    if (complete) await run('excluir', { id:original.id });
    else setError('Alguns cards diferem dos já salvos. O material original foi preservado.');
  }

  async function loadMasters() {
    setBusy(true);
    try {
      let page = 1, more = true;
      const users = [];
      while (more) {
        const response = await listarUsuarios('mestres', page++);
        users.push(...response.usuarios);
        more = response.mais;
      }
      setMasters(users.filter(user => user.papel === 'mestre'));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <fieldset disabled={busy}>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Sincronizando lobby…</p>}
    <div className="lobby-overview">
    <section className="lobby-intro">
      {campaign.sistema === 'ordem' && <img alt="" src="/ordem-ordo-realitas.png" />}
      <div className="lobby-row"><strong><Icon path={mdiTextBoxOutline} size={.87} />Apresentação</strong>
        {data && !editingIntro && <button type="button" onClick={() => setEditingIntro(true)}>{data.sinopse ? 'Editar sinopse' : 'Adicionar sinopse'}</button>}
      </div>
    {data && (editingIntro ? <form onSubmit={event => {
      event.preventDefault();
      run('sinopse', { sinopse: event.currentTarget.elements.sinopse.value });
    }}>
      <label>Sinopse pública da campanha<textarea name="sinopse" rows={5} maxLength={6000} defaultValue={data.sinopse ?? campaign.descricao ?? campaign.sinopse ?? ''} /></label>
      <div className="lobby-row"><button>Salvar sinopse</button>
        <button type="button" onClick={() => setEditingIntro(false)}>Cancelar</button></div>
    </form> : <p>{(data.sinopse ?? campaign.descricao ?? campaign.sinopse) || 'Adicione uma sinopse para apresentar a campanha aos jogadores.'}</p>)}
    </section>
    <section>
    <div className="lobby-row"><strong><Icon path={mdiAccountGroupOutline} size={.9} />Personagens · {members.length}</strong>
      {data?.proprietario && <button type="button" onClick={loadMasters}>Definir mestre</button>}
    </div>
    {campaign.codigo && <InviteCode code={campaign.codigo} />}
    {masters?.length === 0 && <p>Nenhuma outra conta de mestre cadastrada.</p>}
    {masters?.length > 0 && <form onSubmit={event => {
      event.preventDefault();
      run('atribuir', { mestre: event.currentTarget.elements.mestre.value || null });
      setMasters(null);
    }}>
      <label>Mestre responsável<select name="mestre" defaultValue={data.mestre || ''}>
        <option value="">Somente o proprietário</option>
        {masters.map(user => <option key={user.id} value={user.id}>{user.nome} · {user.id.slice(0, 6)}</option>)}
      </select></label>
      <button>Salvar responsável</button>
    </form>}
    </section>
    </div>
    {data && <>
      {!!members.length && <p>Envie cada chave em particular. Gerar outra invalida a anterior.</p>}
      {members.map(member => {
        const enabled = data.acessos.includes(member.id);
        return <div className="lobby-card" key={member.id}>
          <div className="lobby-row">
            <strong>{member.nome}</strong>
            <small>{enabled ? 'Chave ativa' : 'Sem chave'}</small>
            <button type="button" onClick={() => {
              if (!enabled || window.confirm('Invalidar a chave anterior e gerar outra?')) run('gerar', { membro: member.id });
            }}>{enabled ? 'Trocar chave' : 'Gerar chave'}</button>
            {enabled && <button type="button" onClick={() => run('revogar', { membro: member.id })}>Revogar</button>}
          </div>
          {issued === member.id && <label>Chave de {member.nome} · copie agora
            <input readOnly value={data.novaChave} onFocus={event => event.target.select()} />
          </label>}
        </div>;
      })}
      <div className="lobby-row lobby-library">
        <h3><Icon path={mdiBookLockOutline} size={1} />Biblioteca privada</h3>
        <button type="button" aria-label="Atualizar biblioteca" title="Atualizar biblioteca" onClick={() => run('listar')}><Icon path={mdiRefresh} size={.8} /></button>
        {!draft && <>
          <button type="button" aria-expanded={importing} onClick={() => setImporting(!importing)}><Icon path={mdiFileUploadOutline} size={.8} />Importar PDF ou imagens</button>
          <button type="button" className="lobby-new" onClick={() => setDraft({ tipo: 'Homebrew' })}><Icon path={mdiPlus} size={.8} />Novo material</button>
        </>}
      </div>
      <div hidden={!importing || !!draft}><MaterialImport publish={itens => run('importar', { itens })} /></div>
      {draft && <form className="lobby-card" key={draft.id || 'novo'} onSubmit={event => {
        event.preventDefault();
        run('salvar', { id: draft.id, ...Object.fromEntries(new FormData(event.currentTarget)) });
      }}>
        <label>Tipo<select name="tipo" defaultValue={draft.tipo}><option>Homebrew</option><option>Suplemento</option></select></label>
        <label>Categoria<select name="categoria" defaultValue={draft.categoria || 'Outros'}>
          {categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>Título<input name="titulo" defaultValue={draft.titulo} required maxLength={100} /></label>
        <label>Conteúdo<textarea name="texto" defaultValue={draft.texto} required rows={7} maxLength={30000} placeholder="Descreva a regra, os requisitos e os efeitos." /></label>
        <label>Rolagem opcional<input name="dados" defaultValue={draft.dados} placeholder="2d6+3" maxLength={11}
          pattern="([1-9][0-9]?|100)[dD](4|6|8|10|12|20|100)([+\-][0-9]{1,3})?" /></label>
        <div className="lobby-row"><button>{draft.id ? 'Salvar alterações' : 'Publicar na campanha'}</button>
          <button type="button" onClick={() => setDraft(null)}>Cancelar</button></div>
      </form>}
      {!draft && <Materials items={data.materiais} edit={setDraft} split={splitMaterial} remove={item => {
        if (window.confirm('Excluir “' + item.titulo + '” desta campanha?')) run('excluir', { id: item.id });
      }} />}
    </>}
  </fieldset>;
}

export default function CampaignLobby({ campaign, master, linked = [], playerCode }) {
  const [selected, setSelected] = useState('');
  const member = linked.find(item => item.id === selected) || linked[0];
  if (String(campaign.id).startsWith('demo')) return <p>A biblioteca privada está disponível em campanhas online.</p>;
  return <section className="campaign-lobby" data-system={campaign.sistema} aria-label="Materiais da campanha">
    {master ? <MasterLibrary key={campaign.id} campaign={campaign} /> : member && <>
      <h3>Biblioteca privada</h3>
      {linked.length > 1 && <label>Usar como<select value={member.id} onChange={event => setSelected(event.target.value)}>
        {linked.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
      </select></label>}
      <PlayerLibrary key={member.id + ':' + playerCode} campaign={campaign} member={member} playerCode={playerCode} />
    </>}
  </section>;
}
