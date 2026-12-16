import React, { useEffect, useRef, useState } from 'react';
import Icon from '@mdi/react';
import { mdiArrowRight, mdiClose, mdiDiceD20Outline } from '@mdi/js';
import { buscarCampanhaPorCodigo, listarCampanhasDaFicha, vincularFicha } from '../../services/mesaApi';
import { readOrdemSheets, writeOrdemSheets } from '../../services/ordemSheet';
import { campaignSystem } from '../../utils/campaignSystem';
import './OrdemTabletopEntry.css';

function invitationCode(value) {
  const input = value.trim();
  if (!input.includes('?')) return input.toUpperCase();
  const params = new URLSearchParams(input.split('?')[1].split('#')[0]);
  return (params.get('conviteCampanha') || params.get('mesa') || params.get('campanha') || '').trim().toUpperCase();
}

function tabletopHref(code, member) {
  return '/?' + new URLSearchParams({ campanha: code, sistema: 'ordem', papel: 'jogador', vinculo: member });
}

export default function OrdemTabletopEntry({ sheet, title }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [tables, setTables] = useState(null);
  const [failed, setFailed] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [input, setInput] = useState(() => new URLSearchParams(window.location.search).get('mesa') || '');
  const member = 'ordem:' + sheet.id;

  useEffect(() => {
    if (!open) return;
    let active = true;
    listarCampanhasDaFicha(member, { resumo: true }).then(results => {
      if (active) setTables(results.filter(item => item?.codigo && campaignSystem(item) === 'ordem'));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [open, member]);

  async function join(event) {
    event.preventDefault();
    if (joining) return;
    const code = invitationCode(input);
    if (!code) return setError('Informe o código ou cole o link de convite do mestre.');
    setJoining(true);
    setError('');
    try {
      const campaign = await buscarCampanhaPorCodigo(code);
      if (!campaign) throw new Error('Campanha não encontrada. Confira o código.');
      if (campaignSystem(campaign) !== 'ordem') throw new Error('Este código pertence a uma campanha de outro sistema.');
      const stored = readOrdemSheets();
      if (!stored.some(item => item.id === sheet.id)) await writeOrdemSheets([...stored, sheet]);
      if (!campaign.membros?.some(item => item.ficha_id === member)) {
        await vincularFicha(campaign.id, member, { nome: title });
      }
      window.location.assign(tabletopHref(code, member));
    } catch (failure) {
      setError(failure.message || 'Não foi possível entrar na mesa. Tente novamente.');
      setJoining(false);
    }
  }

  return <>
    <button type="button" className="os-table-trigger" aria-haspopup="dialog" onClick={() => {
      setError('');
      setFailed(false);
      setTables(null);
      setOpen(true);
      dialog.current.showModal();
    }}><Icon path={mdiDiceD20Outline} size={0.8} />Tabletop 2D</button>
    <dialog className="os-table-entry" ref={dialog} aria-labelledby="os-table-heading"
      onClose={() => setOpen(false)} onCancel={event => { if (joining) event.preventDefault(); }}>
      <button className="os-table-close" type="button" aria-label="Fechar" disabled={joining}
        onClick={() => dialog.current.close()}><Icon path={mdiClose} size={0.8} /></button>
      <small>Ordem Paranormal · Tabletop 2D</small>
      <h2 id="os-table-heading">Jogar como {title}</h2>
      <form onSubmit={join}>
        <label htmlFor="os-table-code">Código ou link de convite</label>
        <div>
          <input id="os-table-code" placeholder="Cole o convite ou digite o código" autoComplete="off"
            value={input} disabled={joining} onChange={event => { setInput(event.target.value); setError(''); }} />
          <button disabled={joining || !input.trim()}>{joining ? 'Entrando…' : 'Entrar'}</button>
        </div>
        {error && <p className="os-error" role="alert">{error}</p>}
      </form>
      <h3>Mesas deste agente</h3>
      {failed ? <p role="status">Não foi possível listar as mesas. Você ainda pode usar um convite.</p>
        : !tables ? <p role="status">Buscando mesas…</p>
        : !tables.length ? <p>Nenhuma mesa vinculada. Peça um convite ao mestre para começar.</p>
        : tables.map(table => <a key={table.codigo} href={joining ? undefined : tabletopHref(table.codigo, member)}>
          <span><strong>{table.nome || 'Campanha'}</strong><small>{table.codigo}</small></span>
          Entrar <Icon path={mdiArrowRight} size={0.8} />
        </a>)}
    </dialog>
  </>;
}
