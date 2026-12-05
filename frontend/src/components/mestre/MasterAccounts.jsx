import React, { useEffect, useState } from 'react';
import Icon from '@mdi/react';
import { mdiAccountGroupOutline, mdiChevronLeft, mdiChevronRight, mdiShieldAccountOutline } from '@mdi/js';
import { listarUsuarios } from '../../services/masterAccounts';
import '../../styles/MasterAccounts.css';

const grupos = [
  { id: 'jogadores', nome: 'Jogadores', icone: mdiAccountGroupOutline },
  { id: 'mestres', nome: 'Mestres', icone: mdiShieldAccountOutline },
];
const papeis = { jogador: 'Jogador', mestre: 'Mestre', proprietario: 'Proprietário' };
export default function MasterAccounts({ usuarioMestre, sistema: tema = 'darkness' }) {
  const [consulta, setConsulta] = useState({ grupo: 'jogadores', pagina: 1 });
  const [resultado, setResultado] = useState(null);
  const [erroLista, setErroLista] = useState('');
  const { grupo, pagina } = consulta;

  useEffect(() => {
    if (usuarioMestre?.papel !== 'proprietario') return;
    const controller = new AbortController();
    listarUsuarios(consulta.grupo, consulta.pagina, controller.signal).then(dados => {
      if (!controller.signal.aborted) setResultado(dados);
    }).catch(error => {
      if (!controller.signal.aborted) setErroLista(error.message);
    });
    return () => controller.abort();
  }, [consulta, usuarioMestre?.papel]);

  function consultar(grupo, pagina = 1) {
    setResultado(null);
    setErroLista('');
    setConsulta({ grupo, pagina });
  }

  const overview = <>
      <header className="master-hero">
        <img src={tema === 'ordem' ? '/logo-ordem-paranormal.png' : '/simbolo-darkness.png'} alt="" />
        <div>
          <span className="master-role"><Icon path={mdiShieldAccountOutline} size={0.65} /> Área do proprietário</span>
          <h1>Dashboard Master</h1>
          <p>Gerencie acessos, campanhas e personagens em um só painel.</p>
        </div>
      </header>
      <div className="master-content master-content-directory">
        <section className="master-directory" aria-labelledby="master-users-title">
          <div className="master-card-heading"><span className="master-avatar"><Icon path={mdiAccountGroupOutline} size={0.95} /></span><h2 id="master-users-title">Usuários cadastrados</h2></div>
          <div className="master-filters" role="group" aria-label="Tipo de usuário">
            {grupos.map(item => <button key={item.id} type="button" aria-pressed={grupo === item.id} onClick={() => consultar(item.id)}><Icon path={item.icone} size={0.72} />{item.nome}</button>)}
          </div>
          {erroLista ? <div className="master-list-message"><p role="alert">{erroLista}</p><button type="button" onClick={() => consultar(grupo, pagina)}>Tentar novamente</button></div>
            : !resultado ? <p className="master-list-message" role="status">Carregando usuários…</p>
            : resultado.usuarios.length ? <ul className="master-users">
              {resultado.usuarios.map(usuario => <li key={usuario.id}>
                <span className="master-avatar master-user-initial" aria-hidden="true">{usuario.nome.trim().charAt(0).toLocaleUpperCase('pt-BR')}</span>
                <div className="master-user-name"><strong>{usuario.nome}</strong>
                  {usuario.atualizadoEm && <small>Atualizado em {new Date(usuario.atualizadoEm).toLocaleDateString('pt-BR')}</small>}
                </div>
                <span className="master-user-role" data-role={usuario.papel}>{papeis[usuario.papel]}</span>
              </li>)}
            </ul> : <p className="master-list-message">Nenhum perfil nesta página.</p>}
          {resultado && (pagina > 1 || resultado.mais) && <div className="master-pagination">
            <button type="button" aria-label="Página anterior" disabled={pagina <= 1} onClick={() => consultar(grupo, pagina - 1)}><Icon path={mdiChevronLeft} size={0.9} /></button>
            <span>Página {pagina}</span>
            <button type="button" aria-label="Próxima página" disabled={!resultado.mais} onClick={() => consultar(grupo, pagina + 1)}><Icon path={mdiChevronRight} size={0.9} /></button>
          </div>}
        </section>

      </div>
  </>;
  if (usuarioMestre?.papel !== 'proprietario') return null;
  return <section className="master-accounts master-accounts-embedded" data-system={tema} aria-label="Dashboard Master">{overview}</section>;
}
