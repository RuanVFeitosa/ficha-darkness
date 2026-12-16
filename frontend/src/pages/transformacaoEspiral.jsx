import { isProtocolSheet } from '../data/protocoloDarkness';
import SkillEvolution from '../components/espiral/SkillEvolution';
import ProtocolLogo from '../components/ui/ProtocolLogo';
import { darknessAbilityName } from '../utils/darknessAbilityName';
import { buscarFichaEspiral, salvarFichaEspiral } from '../services/espiralApi';
import EspiralDice from '../components/espiral/EspiralDice';
import { espiralDie } from '../utils/espiralDice';
import React, { useEffect, useState, useRef } from "react";
import {
  mdiArrowLeft, mdiCreation, mdiChartTimelineVariant, mdiBookOpenPageVariant, mdiSourceBranch, mdiDiamondStone,
  mdiLockOutline,
  mdiMinus,
  mdiPlus,
} from "@mdi/js";
import Icon from "@mdi/react";
import { ATTRIBUTES, GRADES, RESOURCES, VERTENTE_HABILIDADES, VERTENTES, freshSheet, normalizarFichaEspiral } from "../data/espiral";
import DarknessTransformationCatalog from '../components/espiral/DarknessTransformationCatalog';
import "../styles/TransformationAttributes.css";
import "../styles/TransformationResources.css";
import "../styles/TransformacaoEspiral.css";

const storageKey = (id) => `espiral:sheet:v1:${id}`;
const pendingKey = (id) => `espiral:pending:${id}`;
function hasPendingSheet(id) {
  try {
    return localStorage.getItem(pendingKey(id)) &&
      JSON.parse(localStorage.getItem(storageKey(id)) || 'null')?.version === 1;
  } catch {
    return false;
  }
}

function cacheAdvance(id, next) {
  let previous;
  let createdMarker = false;
  try {
    previous = localStorage.getItem(storageKey(id));
    const snapshot = JSON.stringify(next);
    if (!localStorage.getItem(pendingKey(id))) {
      localStorage.setItem(pendingKey(id), '1');
      createdMarker = true;
    }
    localStorage.setItem(storageKey(id), snapshot);
    return { persisted: true, snapshot };
  } catch {
    // Uma falha de quota não deve marcar a versão antiga como uma compra nova.
    if (createdMarker) {
      try { localStorage.removeItem(pendingKey(id)); } catch { /* Cache indisponível. */ }
    }
    return { persisted: false, snapshot: previous };
  }
}
const loadSheet = (id) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(id)) || "null");
    return saved?.version === 1 ? normalizarFichaEspiral(saved) : freshSheet();
  } catch {
    return freshSheet();
  }
};
const resourceCosts = [0, 1, 2, 3, 4];
const attributeCosts = [0, 0, 3, 4, 5, 6];
const roman = ["0", "I", "II", "III", "IV"];

export default function TransformacaoEspiral() {
  const id =
    new URLSearchParams(window.location.search).get("ficha") || "principal";
  const [sheet, setSheet] = useState(() => loadSheet(id));
  const protocol = isProtocolSheet(sheet);
  const [activeSection, setActiveSection] = useState(() =>
    new URLSearchParams(window.location.search).get("pericia") ? "recursos" : "habilidades");
  const [selectedVertente, setSelectedVertente] = useState(sheet.vertente);
  const [notice, setNotice] = useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const busyRef=useRef(false);
  useEffect(() => {
    let active=true;
    buscarFichaEspiral(id).then(remote => {
      if (!active || !remote || hasPendingSheet(id)) return;
      setSheet(remote);
      localStorage.setItem(storageKey(id),JSON.stringify(remote));
    }).catch(() => {}).finally(() => {if(active)setLoading(false);});
    return () => {active=false;};
  },[id]);
  const points = Math.max(0, Number(sheet.evolution?.points) || 0);
  const vertenteAbility = VERTENTE_HABILIDADES[sheet.vertente] || VERTENTE_HABILIDADES.Metódica;
  const savedVertente = sheet.evolution?.vertente?.nome;
  const vertenteLevel = savedVertente === sheet.vertente
    ? Math.max(1, Math.min(3, Number(sheet.evolution?.vertente?.nivel) || 1))
    : 1;
  useEffect(() => {
    setSelectedVertente(sheet.vertente);
  }, [sheet.vertente]);
  const characterName = sheet.name || "ARQUIVO SEM IDENTIDADE";
  const save = async (next, message) => {
    if (loading || busyRef.current) return;
    busyRef.current=true;setSaving(true);
    const cache = cacheAdvance(id, next);
    setNotice('Salvando avanço…');
    const applyAdvance = () => {
      setSheet(next);
      window.dispatchEvent(new CustomEvent('espiral:sheet-updated',{detail:{id,sheet:next}}));
    };
    if (cache.persisted) applyAdvance();
    try {
      const saved=await salvarFichaEspiral(id,next);
      if (!saved) throw new Error('Não foi possível compartilhar esta ficha.');
      if (!cache.persisted) applyAdvance();
      try {
        if (localStorage.getItem(storageKey(id)) === cache.snapshot) {
          localStorage.removeItem(pendingKey(id));
        }
      } catch { /* O servidor já confirmou a compra. */ }
      setNotice(cache.persisted ? message : message + ' Salvo no servidor. Cópia local indisponível.');
    } catch {
      setNotice(cache.persisted
        ? 'Avanço salvo neste dispositivo. A sincronização está pendente. A compra e o desconto foram preservados.'
        : 'Não foi possível salvar neste dispositivo nem confirmar o avanço no servidor. Reabra a ficha para conferir o saldo antes de tentar novamente.');
    } finally {busyRef.current=false;setSaving(false);}
  };
  const upgradeResource = (name) => {
    const current = Number(sheet.resources?.[name]) || 0;
    const next = current + 1;
    const cost = resourceCosts[next];
    if (next > 4 || points < cost) return;
    save(
      {
        ...sheet,
        resources: { ...sheet.resources, [name]: next },
        evolution: { ...(sheet.evolution || {}), points: points - cost },
      },
      `${name} avançou para Grau ${roman[next]}.`,
    );
  };
  const downgradeResource = (name) => {
    const current = Math.max(0, Math.min(4, Number(sheet.resources?.[name]) || 0));
    if (current <= 0) return;
    const refund = resourceCosts[current];
    save(
      {
        ...sheet,
        resources: { ...sheet.resources, [name]: current - 1 },
        evolution: { ...(sheet.evolution || {}), points: points + refund },
      },
      `${name} reduzido para Grau ${roman[current - 1]}. Você recebeu ${refund} ${refund === 1 ? "ponto" : "pontos"} de evolução.`,
    );
  };
  const upgradeAttribute = (key) => {
    const current = Number(sheet.attributes?.[key]) || 1;
    const next = current + 1;
    const cost = attributeCosts[next];
    if (next > 5 || points < cost) return;
    save(
      {
        ...sheet,
        attributes: { ...sheet.attributes, [key]: next },
        evolution: { ...(sheet.evolution || {}), points: points - cost },
      },
      `${ATTRIBUTES[key].name} avançou para o Estágio ${next}.`,
    );
  };
  const downgradeAttribute = (key) => {
    const current = Math.max(1, Math.min(5, Number(sheet.attributes?.[key]) || 1));
    if (current <= 1) return;
    const refund = attributeCosts[current];
    save({
      ...sheet,
      attributes: { ...sheet.attributes, [key]: current - 1 },
      evolution: { ...(sheet.evolution || {}), points: points + refund },
    }, `${ATTRIBUTES[key].name} reduzido para o Estágio ${current - 1}. Você recebeu ${refund} pontos de evolução.`);
  };
  const acquireAbility = (ability, abilityCategory) => {
    const id = `${abilityCategory}:${ability[0]}`;
    const current = sheet.evolution?.abilities || [];
    if (points < 3 || current.some((item) => item.id === id)) return;
    save(
      {
        ...sheet,
        evolution: {
          ...(sheet.evolution || {}),
          points: points - 3,
          abilities: [
            ...current,
            { id, name: ability[0], category: abilityCategory, level: 1 },
          ],
        },
      },
      `${darknessAbilityName(ability[0])} foi incorporada ao arquivo.`,
    );
  };
  const upgradeAbility = (id) => {
    const current = sheet.evolution?.abilities || [];
    const ability = current.find((item) => item.id === id);
    if (!ability || ability.level >= 3 || points < 3) return;
    save(
      {
        ...sheet,
        evolution: {
          ...(sheet.evolution || {}),
          points: points - 3,
          abilities: current.map((item) =>
            item.id === id ? { ...item, level: item.level + 1 } : item,
          ),
        },
      },
      `${darknessAbilityName(ability.name)} avançou para o Nível ${ability.level + 1}.`,
    );
  };
  const upgradeVertente = () => {
    if (vertenteLevel >= 3 || points < 3) return;
    const nextLevel = vertenteLevel + 1;
    save(
      {
        ...sheet,
        evolution: {
          ...(sheet.evolution || {}),
          points: points - 3,
          vertente: { nome: sheet.vertente, nivel: nextLevel },
        },
      },
      `${vertenteAbility.nome} avançou para o Nível ${nextLevel}.`,
    );
  };
  const trocarVertente = () => {
    if (!VERTENTES[selectedVertente] || selectedVertente === sheet.vertente) return;
    save(
      {
        ...sheet,
        vertente: selectedVertente,
        evolution: {
          ...(sheet.evolution || {}),
          vertente: { nome: selectedVertente, nivel: 1 },
        },
      },
      `Vertente alterada para ${selectedVertente}. A habilidade começa no Nível 1.`,
    );
  };
  const sections = [
    ["recursos", protocol ? "Perícias" : "Recursos", mdiCreation],
    ["atributos", "Atributos", mdiChartTimelineVariant],
    ["habilidades", "Habilidades", mdiBookOpenPageVariant],
    ["vertente", "Vertente", mdiSourceBranch],
  ];
  const count = sheet.evolution?.abilities?.length || 0;
  return (
    <main className="transformacao-page">
      <header className="transformacao-hero">
        <div className="dt-masthead">
          <a className="transformacao-back" href={`?sistema=espiral&ficha=${encodeURIComponent(id)}`}>
            <Icon path={mdiArrowLeft} size={0.8} /> Voltar à ficha
          </a>
          <ProtocolLogo />
        </div>
        <div className="dt-banner">
          <div className="dt-identity">
            <h1>Evolução</h1>
            <div><strong>{characterName}</strong><span>{sheet.vertente || "Sem vertente"}</span><span>{count} {count === 1 ? 'habilidade' : 'habilidades'}</span></div>
          </div>
          <div className="transformacao-emblem" aria-hidden="true">
            <svg viewBox="0 0 300 300" fill="none" stroke="currentColor">
              <circle cx="150" cy="150" r="134" strokeDasharray="1 6.016"/>
              <circle cx="150" cy="150" r="125"/><circle cx="150" cy="150" r="104"/>
              <path d="M150 4 296 150 150 296 4 150Z M47 47H253V253H47Z"/>
              {[0,90,180,270].map(angle => <path key={angle} transform={`rotate(${angle} 150 150)`} fill="currentColor" d="M150 6l5 19-5 19-5-19Z"/>)}
            </svg>
            <img src="/simbolo-darkness.png" alt=""/>
          </div>
          <div className="dt-balance" aria-live="polite">
            <span>Pontos disponíveis</span>
            <strong><Icon path={mdiDiamondStone} size={1.15}/>{points} <small>{protocol ? 'PT' : 'PE'}</small></strong>
            <span>{protocol ? 'Pontos de transformação' : 'Pontos de evolução'}</span>
          </div>
        </div>
      </header>
      <section className="transformacao-shell">
        <section className="transformacao-main">
          <nav className="transformacao-tabs" aria-label="Áreas de transformação">
            {sections.map(([key, label, icon], index) => (
              <button key={key} type="button" aria-label={`0${index + 1} ${label}`}
                aria-pressed={activeSection === key} onClick={() => setActiveSection(key)}>
                <Icon path={icon} size={0.88}/>{label}
              </button>
            ))}
          </nav>
          {notice && (
            <p className="transformacao-notice" role="status">
              {notice}
            </p>
          )}
          {activeSection === "recursos" && protocol && (
            <SkillEvolution sheet={sheet} busy={loading || saving} save={save} />
          )}
          {activeSection === "recursos" && !protocol && (
            <section className="dt-resources" aria-label="Evolução de recursos">
              <div className="dt-resources-intro">
                <div><span>Graus de treinamento</span><p>Invista experiência para avançar um grau. Cada passo custa mais que o anterior.</p></div>
                <div className="dt-resource-cost-key" aria-label="Custo por grau">
                  {GRADES.slice(1).map((grade, index) => <span key={grade}><b>{roman[index + 1]}</b>{index + 1} {index === 0 ? "ponto" : "pontos"}</span>)}
                </div>
              </div>
              <div className="dt-resource-grid">
              {RESOURCES.map((name, index) => {
                const current = Number(sheet.resources?.[name]) || 0;
                const next = current + 1;
                const cost = resourceCosts[next];
                const maxed = current >= 4;
                const missing = maxed ? 0 : Math.max(0, cost - points);
                return (
                  <article className={`dt-resource-card ${maxed ? "maxed" : ""}`} key={name} aria-label={`${name}: Grau ${roman[current]} ${GRADES[current]}`}>
                    <header><span>RECURSO / {String(index + 1).padStart(2, "0")}</span><span>{maxed ? "DOMINADO" : `GRAU ${roman[current]}`}</span></header>
                    <h2>{name}</h2>
                    <div className="dt-resource-current"><span>GRAU ATUAL</span><strong>{GRADES[current]}</strong></div>
                    <ol className="dt-resource-track" aria-label={`Progressão: grau ${roman[current]} de IV`}>
                      {GRADES.map((grade, gradeIndex) => <li key={grade} className={gradeIndex <= current ? "reached" : ""} aria-current={gradeIndex === current ? "step" : undefined} title={`${roman[gradeIndex]} · ${grade}`}><span/><small>{roman[gradeIndex]}</small></li>)}
                    </ol>
                    <div className="dt-resource-next">
                      {maxed ? <><span>TRAJETÓRIA COMPLETA</span><strong>Domínio alcançado</strong></> : <><span>PRÓXIMO GRAU · {roman[next]}</span><strong>{GRADES[next]}</strong></>}
                    </div>
                    <footer>
                      <div><span>INVESTIMENTO</span><strong>{maxed ? "—" : `${cost} ${cost === 1 ? "PONTO" : "PONTOS"}`}</strong></div>
                      <div className="dt-resource-actions">
                        <button
                          className="dt-resource-upgrade"
                          type="button"
                          disabled={loading || saving || maxed || points < cost}
                          onClick={() => upgradeResource(name)}
                          aria-label={maxed ? `${name}: grau máximo` : `Avançar ${name} para grau ${roman[next]}`}
                        >
                          {maxed ? <Icon path={mdiLockOutline} size={0.75} /> : <Icon path={mdiPlus} size={0.75} />}{" "}
                          {maxed ? "Grau máximo" : "Avançar recurso"}
                        </button>
                        <button
                          className="dt-resource-downgrade"
                          type="button"
                          disabled={loading || saving || current <= 0}
                          onClick={() => downgradeResource(name)}
                          aria-label={current <= 0 ? `${name}: já está no grau mínimo` : `Reduzir ${name} para grau ${roman[current - 1]} e recuperar ${resourceCosts[current]} pontos`}
                        >
                          {current <= 0 ? <Icon path={mdiLockOutline} size={0.7} /> : <Icon path={mdiMinus} size={0.7} />}{" "}
                          {current <= 0 ? "Grau mínimo" : `Reduzir · recuperar ${resourceCosts[current]} ${resourceCosts[current] === 1 ? "ponto" : "pontos"}`}
                        </button>
                      </div>
                      <small>{maxed ? "Este recurso já atingiu o grau máximo." : missing ? `Faltam ${missing} ${missing === 1 ? "ponto" : "pontos"} de evolução.` : "Pontos suficientes para avançar."}</small>
                    </footer>
                  </article>
                );
              })}
              </div>
            </section>
          )}
          {activeSection === "atributos" && (
            <section className="dt-attributes" aria-label="Evolução de atributos">
              <div className="dt-attributes-intro"><span>Estágios de atributo</span><p>Cada estágio fortalece seu dado de atributo. Veja onde você está e o que muda no próximo passo.</p></div>
              <div className="dt-attribute-grid">
              {Object.entries(ATTRIBUTES).map(([key, attribute], index) => {
                const current = Math.max(1, Math.min(5, Number(sheet.attributes?.[key]) || 1));
                const next = current + 1;
                const cost = attributeCosts[next];
                const maxed = current >= 5;
                const missing = maxed ? 0 : Math.max(0, cost - points);
                return (
                  <article className={`dt-attribute-card ${maxed ? 'maxed' : ''}`} key={key} aria-label={attribute.name}>
                    <header><span>0{index + 1} / ATRIBUTO</span><span>{current} / 5</span></header>
                      <h2>{attribute.name}</h2>
                      <p className="dt-attribute-hint">{attribute.hint}</p>
                    <div className="dt-attribute-current"><div><span>SEU ESTÁGIO</span><strong>{attribute.stages[current - 1]}</strong><small>Estágio {current}</small></div><div className="dt-attribute-die"><EspiralDice value={espiralDie(current * 2 + 2)}/></div></div>
                    <ol className="dt-attribute-track" aria-label={`Progressão de ${attribute.name}: estágio ${current} de 5`}>{attribute.stages.map((stage, i) => <li key={stage} className={i + 1 <= current ? 'reached' : ''} aria-current={i + 1 === current ? 'step' : undefined} title={`Estágio ${i + 1}: ${stage}`}><span/><small>{i + 1}</small></li>)}</ol>
                    <div className="dt-attribute-next">{maxed ? <><span>CAMINHO CONCLUÍDO</span><strong>{attribute.stages[4]}</strong><small>Você alcançou o estágio máximo.</small></> : <><span>PRÓXIMO ESTÁGIO / {next}</span><div><strong>{attribute.stages[next - 1]}</strong><EspiralDice value={espiralDie(next * 2 + 2)}/></div></>}</div>
                    <footer>
                      <div className="dt-attribute-cost"><span>{maxed ? 'PROGRESSÃO' : 'INVESTIMENTO'}</span><strong>{maxed ? 'Completa' : <>{cost}<small> pontos</small></>}</strong></div>
                      <button
                        type="button"
                        aria-label={maxed ? `${attribute.name}: estágio máximo` : `Evoluir ${attribute.name} para o estágio ${next}`}
                        disabled={loading || saving || maxed || points < cost}
                        onClick={() => upgradeAttribute(key)}
                      >
                        {maxed ? 'Estágio máximo' : saving ? 'Salvando…' : 'Evoluir atributo'}<span aria-hidden="true">{maxed ? '✓' : '↗'}</span>
                      </button>
                      <p className="dt-attribute-budget">{maxed ? 'Todos os cinco estágios alcançados.' : missing ? `Faltam ${missing} ponto${missing === 1 ? '' : 's'} de evolução.` : `Saldo após o avanço: ${points - cost} ponto${points - cost === 1 ? '' : 's'}.`}</p>
                      <div className="dt-attribute-reduce">
                        <button type="button" disabled={loading || saving || current <= 1} aria-label={`Diminuir ${attribute.name}`} onClick={() => downgradeAttribute(key)}>
                          <span>− Diminuir estágio</span><strong>{current > 1 ? `+${attributeCosts[current]} pontos` : 'Mínimo'}</strong>
                        </button>
                        <small>{current > 1 ? <EspiralDice value={`Estágio ${current - 1} · d${current * 2 + 2} → d${current * 2} · ${attribute.stages[current - 2]}`}/> : 'O atributo não pode ficar abaixo do estágio 1.'}</small>
                      </div>
                    </footer>
                  </article>
                );
              })}
              </div>
            </section>
          )}
          {activeSection === "habilidades" && (
            <DarknessTransformationCatalog owned={sheet.evolution?.abilities || []} points={points} busy={loading || saving} onAcquire={acquireAbility} onUpgrade={upgradeAbility} />
          )}
          {activeSection === "vertente" && (
            <section className="transformacao-vertente-area">
              <article className="transformacao-vertente-card">
                <span>VERTENTE ATUAL · NÍVEL {vertenteLevel}</span>
                <h2>{sheet.vertente}</h2>
                <h3>{vertenteAbility.nome}</h3>
                <div className="transformacao-vertente-levels">
                  {vertenteAbility.niveis.map((detail, index) => {
                    const level = index + 1;
                    return (
                      <div className={level === vertenteLevel ? "current" : level === vertenteLevel + 1 ? "next" : ""} key={detail}>
                        <b>NÍVEL {roman[level]}</b>
                        <p><EspiralDice value={detail}/></p>
                      </div>
                    );
                  })}
                </div>
                <div className="transformacao-upgrade-action">
                  <strong>{vertenteLevel >= 3 ? "HABILIDADE NO NÍVEL MÁXIMO" : "PRÓXIMO NÍVEL · 3 PONTOS DE EVOLUÇÃO"}</strong>
                  <button type="button" disabled={loading || saving || vertenteLevel >= 3 || points < 3} onClick={upgradeVertente}>
                    {vertenteLevel >= 3 ? <Icon path={mdiLockOutline} size={0.75} /> : <Icon path={mdiPlus} size={0.75} />}{" "}
                    {vertenteLevel >= 3 ? "Nível máximo" : `Aprimorar para o Nível ${vertenteLevel + 1} · 3 pontos`}
                  </button>
                </div>
              </article>
              <article className="transformacao-vertente-change">
                <span>TROCAR VERTENTE</span>
                <h2>Uma mudança de caminho</h2>
                <p>A troca não custa Pontos de Evolução, mas deve acontecer após um marco narrativo importante e com aprovação do Mestre. A nova Habilidade de Vertente começa no Nível I.</p>
                <label htmlFor="transformacao-vertente-select">NOVA VERTENTE</label>
                <select id="transformacao-vertente-select" value={selectedVertente} onChange={(event) => setSelectedVertente(event.target.value)}>
                  {Object.keys(VERTENTES).map((vertente) => <option value={vertente} key={vertente}>{vertente}</option>)}
                </select>
                <button type="button" disabled={loading || saving || selectedVertente === sheet.vertente} onClick={trocarVertente}>Trocar Vertente · sem custo</button>
              </article>
            </section>
          )}
        </section>
      </section>
    </main>
  );
}
