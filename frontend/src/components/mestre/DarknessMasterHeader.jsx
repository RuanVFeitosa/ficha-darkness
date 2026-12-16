import React, { useRef, useState } from "react";
import Icon from "@mdi/react";
import {
  mdiArrowRight,
  mdiChevronDown,
  mdiChevronRight,
  mdiClose,
  mdiCogOutline,
  mdiLogout,
  mdiMenu,
  mdiNotebookOutline,
  mdiRefresh,
  mdiViewDashboardOutline,
} from "@mdi/js";
import MasterSystemTabs from "./MasterSystemTabs";
import "../../styles/DarknessMasterWorkspace.css";

function Notes({ storageKey }) {
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(storageKey) || "";
    } catch {
      return "";
    }
  });
  const [error, setError] = useState(false);
  function update(event) {
    const text = event.target.value;
    setValue(text);
    try {
      localStorage.setItem(storageKey, text);
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <section className="dw-notes">
      <h2>
        <Icon path={mdiNotebookOutline} size={0.85} />
        Notas da sessão
      </h2>
      <textarea
        aria-label="Notas da sessão"
        placeholder="Pistas, nomes, próximos passos…"
        value={value}
        onChange={update}
      />
      <small role="status">
        {error
          ? "Não foi possível salvar neste navegador."
          : "Salvamento automático neste navegador"}
      </small>
    </section>
  );
}

export default function DarknessMasterHeader({
  usuario,
  seletor,
  areas,
  area,
  agents,
  pending,
  loading,
  onRefresh,
  onNavigate,
  onSair,
  integrado,
  children,
  preview,
}) {
  const [menu, setMenu] = useState(false);
  const dialog = useRef(null);
  const tools = areas.filter((item) =>
    ["regras", "animacoes", "ordem"].includes(item.id),
  );
  if (usuario?.papel === "proprietario")
    tools.push({
      id: "master",
      label: "Dashboard Master",
      icon: mdiCogOutline,
    });
  const workspace = [
    { id: "inicio", label: "Visão geral", icon: mdiViewDashboardOutline },
    ...areas.filter((item) => !tools.includes(item)),
  ];
  const title =
    [...workspace, ...tools].find((item) => item.id === area)?.label ||
    "Darkness";
  const notesKey =
    "darkness:notes:" + (usuario?.id ?? usuario?.nome ?? "local");
  function go(id) {
    setMenu(false);
    onNavigate(id);
    if (!integrado) window.scrollTo(0, 0);
  }
  const navItem = ({ id, label, icon }) => (
    <button
      key={id}
      type="button"
      aria-current={area === id ? "page" : undefined}
      onClick={() => go(id)}
    >
      <Icon path={icon} size={0.8} aria-hidden="true" />
      {label}
      {id === "analises" && pending > 0 && <small>{pending}</small>}
    </button>
  );
  return (
    <div
      className="darkness-workspace"
      onKeyDown={(e) => {
        if (e.key === "Escape") setMenu(false);
      }}
    >
      {!integrado && (
        <aside className="dw-rail" data-open={menu}>
          <details className="dw-brand">
            <summary>
              <img src="/simbolo-darkness.png" alt="" />
              <Icon path={mdiChevronDown} size={0.7} />
            </summary>
            {seletor || <MasterSystemTabs sistema="absoluto" />}
          </details>
          <nav aria-label="Ferramentas de Darkness">
            <span>Mesa</span>
            {workspace.map(navItem)}
            {!!tools.length && (
              <>
                <span>Ferramentas</span>
                {tools.map(navItem)}
              </>
            )}
          </nav>
          {usuario && (
            <footer>
              <a href="/?mestre=1&personagens=1">
                <b>{usuario.nome?.[0] || "M"}</b>
                <span>
                  {usuario.nome}
                  <small>Meus personagens</small>
                </span>
              </a>
              {onSair && (
                <button
                  title="Sair da conta"
                  aria-label="Sair da conta"
                  onClick={onSair}
                >
                  <Icon path={mdiLogout} size={0.8} />
                </button>
              )}
            </footer>
          )}
        </aside>
      )}
      <div className="dw-main">
        <header className="dw-bar">
          {!integrado && (
            <button
              className="dw-menu"
              aria-label="Menu do mestre"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icon path={menu ? mdiClose : mdiMenu} size={1} />
            </button>
          )}
          <span>
            Painel do Mestre <Icon path={mdiChevronRight} size={0.65} />
          </span>
          <strong>{title}</strong>
          {area !== "inicio" && (
            <button
              title="Notas da sessão"
              aria-label="Notas da sessão"
              onClick={() => dialog.current.showModal()}
            >
              <Icon path={mdiNotebookOutline} size={0.8} />
              <span>Notas</span>
            </button>
          )}
          {onRefresh && (
            <button
              title="Atualizar dados"
              aria-label="Atualizar dados"
              disabled={loading}
              onClick={onRefresh}
            >
              <Icon path={mdiRefresh} size={0.85} spin={loading} />
            </button>
          )}
        </header>
        <div className="dw-body">
          {area === "inicio" ? (
            <>
              <section
                className="dw-hero"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg,#100f0ec9,transparent 75%),url(/darkness-eclipse.jpg)",
                }}
              >
                <span>Darkness</span>
                <h1>Painel do Mestre</h1>
                <button className="dw-primary" onClick={() => go("campanha")}>
                  Abrir campanhas <Icon path={mdiArrowRight} size={0.75} />
                </button>
              </section>
              <div className="dw-shortcuts">
                {areas
                  .filter(({ id }) =>
                    [
                      "fichas",
                      "inimigos",
                      pending == null ? "loja" : "analises",
                    ].includes(id),
                  )
                  .map(({ id, icon, label }) => (
                    <button key={id} onClick={() => go(id)}>
                      <Icon path={icon} size={1} />
                      <span>
                        {label}
                        <small>
                          {id === "fichas"
                            ? agents == null
                              ? "Meu perfil"
                              : agents + (agents === 1 ? " ficha" : " fichas")
                            : id === "inimigos"
                              ? "NPCs e ameaças"
                              : id === "loja"
                                ? "Equipamentos"
                                : pending
                                  ? pending +
                                    (pending === 1 ? " pendente" : " pendentes")
                                  : "Nenhuma pendência"}
                        </small>
                      </span>
                      <Icon path={mdiChevronRight} size={0.8} />
                    </button>
                  ))}
              </div>
              <div className="dw-desk">
                {preview}
                <Notes key={notesKey} storageKey={notesKey} />
              </div>
            </>
          ) : (
            <>
              {area !== "master" && (
                <div className="dw-heading">
                  <h1>{title}</h1>
                  {area === "fichas" && agents != null && (
                    <a className="dw-primary" href="/?criar=1&sistema=darkness">
                      ＋ Novo personagem
                    </a>
                  )}
                </div>
              )}
              <dialog
                ref={dialog}
                className="dw-dialog"
                aria-label="Notas da sessão"
              >
                <button
                  aria-label="Fechar notas"
                  onClick={() => dialog.current.close()}
                >
                  <Icon path={mdiClose} size={0.85} />
                </button>
                <Notes key={notesKey} storageKey={notesKey} />
              </dialog>
            </>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
