import Icon from '@mdi/react';
import { mdiMapOutline, mdiAccountMultipleOutline, mdiSwordCross, mdiClose, mdiPlus } from '@mdi/js';
import React, { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { ativarCena, atualizarInimigoCampanha, atualizarModoCombate, atualizarModoInvestigacao,
  definirIniciativa, removerIniciativa, salvarTurnoCombate } from '../services/mesaApi';
import { initiativeOrder } from '../utils/initiativeOrder';
import { nextCombatTurn } from '../utils/combatTurn';
import { condicoes } from '../data/criacao/condicoes';
import CombatTurnControls from '../components/tabletop/CombatTurnControls';
import ParticipantDossiers from '../components/tabletop/ParticipantDossiers';

const Encounter = lazy(() => import('../components/espiral/EspiralEncounterViewer'));
const kinds = { jogador: 'Ficha', npc: 'NPC', inimigo: 'Inimigo', boss: 'Boss' };

function sheetUrl(member, campaign) {
  const id = member.ficha_id;
  const params = new URLSearchParams({ embed: 'mesa', campanhaTeste: campaign.codigo });
  if (/^espiral[:_]/.test(id)) {
    params.set('sistema', 'espiral');
    params.set('ficha', id.slice(8));
  } else {
    params.set('sistema', 'darkness');
    params.set('senha', id);
    params.set('ficha', member.nome || id);
  }
  return '/?' + params;
}

function Dossier({ campaign, characters, place, save }) {
  const [key, select] = useState('');
  const [full, expand] = useState(false);
  const records = [
    ...(campaign.membros || []).filter(m => m.ficha_id && !/^custom3d:/.test(m.ficha_id))
      .map(member => ({ key: 'sheet:' + member.ficha_id, member, sheet: characters[member.ficha_id] || {}, kind: 'jogador' })),
    ...(campaign.inimigos || []).map(enemy => ({
      key: 'enemy:' + enemy.id, enemy, sheet: { ...enemy.dados, ...enemy },
      kind: enemy.bossIniciativa ? 'boss' : enemy.tipo || enemy.dados?.tipo || 'inimigo',
    })),
  ];
  if (!records.length) return <p>Vincule uma ficha ou um encontro à campanha.</p>;
  const record = records.find(item => item.key === key) || records[0];
  const { member, enemy, sheet } = record;
  const name = item => item.sheet.nome || item.sheet.name || item.member?.nome || 'Sem nome';
  const active = Array.isArray(sheet.condicoesAtivas) ? sheet.condicoesAtivas : [];
  const change = (field, value, region) => {
    const resource = region ? sheet.membros[region] : sheet[field];
    const current = Math.max(0, Math.min(Number(value), resource?.max ?? Infinity));
    if (!Number.isFinite(current)) return;
    const next = typeof resource === 'number' ? current : { ...resource, atual: current };
    save({ ...enemy, [field]: region ? { ...sheet.membros, [region]: next } : next });
  };
  return <>
    <label>Participante<select value={record.key} onChange={event => { select(event.target.value); expand(false); }}>
      {records.map(item => <option key={item.key} value={item.key}>{kinds[item.kind] || 'Encontro'} · {name(item)}</option>)}
    </select></label>
    {member && <button onClick={() => expand(!full)}>{full ? 'Ver resumo' : 'Abrir ficha completa'}</button>}
    {enemy && <button disabled={!place} onClick={() => place(enemy)}>Colocar no mapa</button>}
    {member && full ? <iframe key={record.key} title={'Ficha de ' + name(record)} src={sheetUrl(member, campaign)} /> :
      enemy && sheet.sistema === 'espiral' ?
        <Suspense fallback={<p>Carregando encontro…</p>}><Encounter key={record.key} record={enemy} onChange={save} /></Suspense> :
        <div key={record.key}>
          <ParticipantDossiers members={[member || { ficha_id: record.key, nome: name(record) }]}
            characters={{ [member?.ficha_id || record.key]: sheet }} onResourceChange={enemy ? change : undefined} />
          <h3>Condições</h3>
          <p>{active.map(id => condicoes.find(c => c.classe === id)?.nome || id).join(' · ') || 'Sem condições registradas'}</p>
          {enemy && <div className="dt-conditions">{condicoes.map(({ classe, nome, descricao }) =>
            <button key={classe} title={descricao} aria-pressed={active.includes(classe)}
              onClick={() => save({ ...enemy, condicoesAtivas: active.includes(classe)
                ? active.filter(id => id !== classe) : [...active, classe] })}>{nome}</button>)}</div>}
        </div>}
  </>;
}

export default function SessionPanel({ session, catalog, characters, tab, setTab, add, filter }) {
  const { campaign, update, stage } = session;
  const tabs = [['Mapas', mdiMapOutline], ['Fichas', mdiAccountMultipleOutline], ['Combate', mdiSwordCross]];
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const { membros, inimigos, iniciativas } = campaign;
  const entries = useMemo(() => initiativeOrder({ membros, inimigos, iniciativas }, characters),
    [membros, inimigos, iniciativas, characters]);
  const turn = campaign.turnoCombate;
  const current = entries.find(item => item.chave === turn?.chave);
  const combat = campaign.combateAtivo;
  const investigation = campaign.investigacaoAtiva;
  const patch = fn => update(previous => previous?.id === campaign.id ? { ...previous, ...fn(previous) } : previous);
  async function run(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (e) { setError(e.message || 'Não foi possível confirmar a ação.'); }
    finally { lock.current = false; setBusy(false); }
  }
  function activate(map) {
    run(async () => {
      if (!stage.current) throw new Error('Aguarde o carregamento do mapa.');
      const scene = campaign.cenas.find(item => item.id === map.sceneId);
      await ativarCena(campaign.id, scene.id, 'mapa', map.mediaId);
      const change = { cenaAtiva: scene, modo: 'mapa', midiaAtivaId: map.mediaId };
      if (map.source === '3d' && stage.current?.apply) stage.current.apply({ ...campaign, ...change });
      else patch(() => change);
    });
  }
  function mode(isCombat) {
    run(async () => {
      const enabled = !(isCombat ? combat : investigation);
      await (isCombat ? atualizarModoCombate : atualizarModoInvestigacao)(campaign.id, enabled, false);
      patch(() => ({ combateAtivo: isCombat && enabled, investigacaoAtiva: !isCombat && enabled, turnoCombate: null }));
    });
  }
  function advance(action, target) {
    run(async () => {
      const next = nextCombatTurn(turn, entries, action, target);
      const saved = await salvarTurnoCombate(campaign.id, next, turn?.revision || 0);
      patch(previous => previous.combateAtivo && (previous.turnoCombate?.revision || 0) === (turn?.revision || 0)
        ? { turnoCombate: saved } : {});
    });
  }
  function score(key, name, value) {
    run(async () => {
      if (value === null) await removerIniciativa(campaign.id, key);
      else {
        if (!Number.isSafeInteger(value) || value < 0) throw new Error('Use uma iniciativa inteira a partir de zero.');
        await definirIniciativa(campaign.id, key, value, name);
      }
      patch(previous => {
        const iniciativas = { ...previous.iniciativas };
        if (value === null) delete iniciativas[key];
        else iniciativas[key] = value;
        return { iniciativas };
      });
    });
  }
  const save = record => run(async () => {
    const saved = await atualizarInimigoCampanha(campaign.id, record);
    patch(previous => ({ inimigos: previous.inimigos.map(enemy => enemy.id === saved.id ? saved : enemy) }));
  });
  const listed = catalog.maps.filter(map => !filter || filter === (map.source === '3d' ? 'model' : map.isometric ? 'iso' : 'top'));
  const canPlace = catalog.maps.some(map => map.key === catalog.current.key) && catalog.current.kind === 'map' && !catalog.current.issue && campaign.modo === 'mapa';
  return <aside className="dt-panel" aria-label="Darkness Tabletop" onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}>
    <nav className="dt-launch" aria-label="Ferramentas da sessão">
      {tabs.map(([item, icon]) => <button key={item} type="button" aria-pressed={tab === item}
        onClick={() => setTab(tab === item ? '' : item)}><Icon path={icon} size={.8}/>{item}</button>)}
      {current && combat && <span>R{turn.rodada} · {current.nome}</span>}
    </nav>
    {tab && <div className="dt-drawer">
      <header><h2>{tab === 'Mapas' ? 'Mapas da campanha' : tab}</h2><button onClick={() => setTab('')} aria-label="Fechar painel"><Icon path={mdiClose} size={.75}/></button></header>
      {tab === 'Mapas' && <>{filter && <button onClick={() => setTab('Mapas')}>Mostrar todos os mapas</button>}
        {filter === 'model' ? <a href={'/?' + new URLSearchParams({ criarMapa3d: '1', campanha: campaign.codigo })}>Importar GLB no editor 3D ↗</a> :
          <button className="dt-primary" onClick={() => add({ iso: filter === 'iso' })}><Icon path={mdiPlus} size={.7}/> Adicionar mapa</button>}</>}
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy} aria-busy={busy}>
        {tab === 'Mapas' && (listed.length ? listed.map(map =>
          <button key={map.key} aria-pressed={catalog.current.key === map.key} disabled={catalog.current.key === map.key}
            onClick={() => activate(map)}>{map.isometric ? '2.5D' : map.source.toUpperCase()} · {map.sceneName} / {map.name}</button>) : <p>Nenhum mapa disponível.</p>)}
        {tab === 'Fichas' && <Dossier campaign={campaign} characters={characters} save={save}
          place={canPlace ? record => run(async () => {
            if (!stage.current?.place) throw new Error('Aguarde o carregamento do mapa.');
            await stage.current.place(record);
          }) : null} />}
        {tab === 'Combate' && <>
          <button onClick={() => mode(true)}>{combat ? 'Encerrar combate' : 'Iniciar combate'}</button>
          <button onClick={() => mode(false)}>{investigation ? 'Encerrar investigação' : 'Iniciar investigação'}</button>
          {combat && <CombatTurnControls entries={entries} turn={turn} busy={busy} onAction={advance} />}
          <h3>Iniciativa</h3>
          {entries.map(entry => <form key={entry.chave + ':' + entry.valor} onSubmit={event => {
            event.preventDefault();
            score(entry.chave, entry.nome, event.currentTarget.elements.score.valueAsNumber);
          }}>
            <label>{entry.nome}<input name="score" type="number" required min="0" defaultValue={entry.valor ?? ''} /></label>
            <button>Salvar</button>
            {entry.valor != null && <button type="button" aria-label={'Retirar iniciativa de ' + entry.nome}
              onClick={() => score(entry.chave, entry.nome, null)}>×</button>}
          </form>)}
          {campaign.inimigos?.length > 0 && <form onSubmit={event => {
            event.preventDefault();
            const { enemy, score: value } = event.currentTarget.elements;
            const item = campaign.inimigos.find(record => String(record.id) === enemy.value);
            const npc = (item.tipo || item.dados?.tipo) === 'npc';
            const key = npc ? 'npc:' + item.id : 'inimigo:' + item.id + ':' + crypto.randomUUID();
            score(key, item.nome, value.valueAsNumber);
          }}>
            <select name="enemy" aria-label="Encontro">{campaign.inimigos.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}</select>
            <input name="score" aria-label="Iniciativa do encontro" type="number" required min="0" />
            <button>Adicionar</button>
          </form>}
        </>}
      </fieldset>
    </div>}
  </aside>;
}
