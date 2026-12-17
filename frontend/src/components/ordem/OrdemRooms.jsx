import CollectionBanners from './CollectionBanners';
import TrailPicker from './TrailPicker';
import SurvivorProgression from './SurvivorProgression';
import { trailPowersFor } from '../../services/ordemTrails';
import { AnimatedDetails } from './Disclosure';
import React, { useState } from "react";
import Icon from "@mdi/react";
import { mdiBookOpenOutline, mdiBriefcaseOutline, mdiCheck, mdiChevronRight, mdiDiceD20Outline, mdiDiamondOutline, mdiShieldOutline, mdiSword, mdiTarget } from "@mdi/js";
import { classes } from "../../services/ordemCreation";
import { equipmentCatalog } from "../../services/ordemEquipment";
import { powerCatalog } from "../../services/ordemPowerCatalog";
import { determinationGrowth, initialDetermination, isSurvivor, normalizeOrdem, ordemId, progressionNex, survivorStage } from "../../services/ordemSheet";
import { equipmentIcons } from "./equipmentIcons";
import ElementSymbol from "./ElementSymbol";
import { elementBackdrop } from "./elementBackdrops";

const affinityElements = {
  Sangue: { key: "sangue", opposing: "Morte", accent: "#ff9aa8", glow: "#551a27" },
  Morte: { key: "morte", opposing: "Energia", accent: "#e2dee3", glow: "#39363e" },
  Conhecimento: { key: "conhecimento", opposing: "Sangue", accent: "#f3d589", glow: "#51401f" },
  Energia: { key: "energia", opposing: "Conhecimento", accent: "#ddaaff", glow: "#492461" },
};

function ElementalAffinity({ sheet, element, onPatch, onOpenNex }) {
  const [choice, setChoice] = useState("");
  if (sheet.nex < 50) return <p className="os-muted">A conexão elemental abre em NEX 50%.</p>;
  const selected = element ?? affinityElements[choice];
  const name = element ? sheet.afinidade : choice;
  const active = element && sheet.afinidadeAtiva !== false;
  return <section className={`os-elemental-affinity${element ? "" : " os-affinity-chooser"}`}
    aria-label="Afinidade elemental" style={selected ? { "--affinity-accent": selected.accent } : undefined}>
    {element ? <header className="os-affinity-summary">
      <span className="os-affinity-emblem" aria-hidden="true"><ElementSymbol element={element.key} /></span>
      <div>
        <h3>Afinidade elemental</h3>
        <p className="os-affinity-name">{name}</p>
        <p className="os-affinity-status">{active ? "Afinidade ativa" : "Conexão estabelecida"}</p>
      </div>
    </header> : <>
      <h3>Afinidade elemental</h3>
      <div className="os-affinity-circle" role="group" aria-label="Elemento do Outro Lado">
        <img src="/ordem-salas/transcendencia.png" alt="Selo de Transcendência" />
        {Object.entries(affinityElements).map(([option, info]) => (
          <button type="button" key={option} data-element={info.key} aria-pressed={choice === option}
            style={{ "--affinity-option": info.accent }} onClick={() => setChoice(option)}>
            <span aria-hidden="true"><ElementSymbol element={info.key} /></span>
            {option}
          </button>
        ))}
      </div>
    </>}
    <div className="os-affinity-details" data-element={!element ? selected?.key : undefined}>
    {selected && <>
      <h4>{active ? "Benefícios da afinidade" : "Benefícios após transcender"}</h4>
      <ul>
        <li><span aria-hidden="true"><Icon path={mdiBookOpenOutline} size={.75} /></span><span>Conjure rituais de {name} sem componentes e aprenda os que exigem essa afinidade.</span></li>
        <li><span aria-hidden="true"><Icon path={mdiDiceD20Outline} size={.75} /></span><span>+2d20 contra efeitos de {name} e −2d20 contra efeitos de {selected.opposing}.</span></li>
        <li><span aria-hidden="true"><Icon path={mdiDiamondOutline} size={.75} /></span><span>Escolha novamente poderes paranormais de {name} para receber o benefício de afinidade.</span></li>
      </ul>
    </>}
    {!element && <button type="button" disabled={!selected} onClick={() => onPatch({ afinidade: choice, afinidadeAtiva: false })}>
      Firmar conexão
    </button>}
    </div>
    {element && !active && (sheet.horrorRules?.experience
      ? onOpenNex && <button type="button" onClick={onOpenNex}>Transcender com Agatha</button>
      : <button type="button" onClick={() => onPatch({ afinidadeAtiva: true })}>Transcender e ativar afinidade</button>)}
  </section>;
}

const nexTranscendenceMilestones = [25, 35, 50, 60, 75, 90];

function NexTranscendence({ sheet, element, onPatch, onChoosePower, onOpenAffinity }) {
  const experience = sheet.horrorRules?.experience;
  const used = sheet.nexTranscendence ?? [];
  const next = nexTranscendenceMilestones.find(level => !used.includes(level));
  const available = next !== undefined && sheet.nex >= next;
  const needsAffinity = sheet.nex >= 50 && !Object.hasOwn(affinityElements, sheet.afinidade);
  const nextNex = sheet.nex === 95 ? 99 : sheet.nex + 5;
  const canAdvance = advances[sheet.classe] && sheet.nex >= 5 && sheet.nex <= 95 && sheet.nex % 5 === 0 && !needsAffinity;
  return <section className="os-progression-panel os-nex-transcendence" aria-label="Transcender pelo NEX">
      <div className="os-work-heading"><h3>NEX {sheet.nex}%</h3></div>
      <progress className="os-nex-progress" value={sheet.nex} max={99} aria-label="Progresso de NEX" />
    {experience ? <AnimatedDetails className="os-agatha-exposure">
      <summary>Subir de NEX</summary>
      <div className="os-actions" aria-label="Graus de exposição">
        {[["Moderada", 1], ["Profunda", 2], ["Total", 5]].map(([label, gain]) => (
          <button key={label} type="button" disabled={sheet.nex >= 99}
            onClick={() => onPatch({ nex: Math.min(99, sheet.nex + gain) })}>{label} +{gain}%</button>
        ))}
      </div>
    </AnimatedDetails> : canAdvance && <button type="button" onClick={() => onPatch(advanceProgression(sheet, nextNex))}>Avançar para {nextNex}%</button>}
    {element ? <ElementalAffinity sheet={sheet} element={element} onPatch={onPatch} /> : <div className="os-agatha-affinity">
      <h3>Afinidade elemental</h3>
      {sheet.nex < 50 ? <p>Disponível a partir de NEX 50%.</p>
        : <button type="button" onClick={onOpenAffinity}>Escolher elemento de afinidade</button>}
    </div>}
    {experience && <>
      <h3>Marcos de exposição</h3>
      <ul className="os-nex-milestones">
        {nexTranscendenceMilestones.map(level => <li key={level} data-reached={sheet.nex >= level} aria-current={level === next ? "step" : undefined}>
          <strong>{level}%</strong><small>{used.includes(level) ? "Realizado" : sheet.nex >= level ? "Disponível" : "Bloqueado"}</small>
        </li>)}
      </ul>
    <h3>Ritual de conexão</h3>
    {available ? <>
      <p>Ritual de conexão disponível em <strong>NEX {next}%</strong>.</p>
      <button type="button" disabled={needsAffinity} onClick={() => onChoosePower(next)}>Escolher poder no catálogo</button>
    </> : <p>{next === undefined ? "Todos os rituais de conexão foram realizados." : `O próximo ritual de conexão abre em NEX ${next}%.`}</p>}
    </>}
  </section>;
}

const rooms = [
  {
    id: "ivete",
    title: "Loja de Armas da Ivete",
    description: "Itens, armas e proteções",
  },
  {
    id: "agatha",
    title: "Sala de Rituais da Agatha",
    description: "Poderes e rituais",
  },
  {
    id: "transcendencia",
    title: "Sala de Transcendência",
    description: "NEX, trilhas e habilidades de classe",
  },
];

const equipmentGroupIcons = {
  Armas: mdiSword,
  Proteções: mdiShieldOutline,
  Munições: mdiTarget,
  Equipamentos: mdiBriefcaseOutline,
  "Itens paranormais": mdiDiamondOutline,
  "Itens amaldiçoados": mdiBookOpenOutline,
};

const equipmentIcon = (item) => equipmentIcons[item.name] ?? equipmentGroupIcons[item.group];

function Equipment({ sheet, onPatch }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [added, setAdded] = useState("");
  const [source, setSource] = useState("Todas");
  const [selectedItem, setSelectedItem] = useState(null);
  const visible = equipmentCatalog.filter(
    (item) =>
      (source === "Todas" || (item.source || "Livro Base") === source) &&
      (!group || item.group === group) &&
      normalizeOrdem(item.name).includes(normalizeOrdem(query.trim())),
  );
  const featuredItem = visible.includes(selectedItem)
    ? selectedItem
    : visible[0];

  function add(item) {
    const existing = sheet.inventory.find(
      (entry) => entry.catalogKey === item.name,
    );
    const inventory = existing
      ? sheet.inventory.map((entry) =>
          entry.id === existing.id
            ? { ...entry, quantity: (entry.quantity || 1) + 1 }
            : entry,
        )
      : [
          ...sheet.inventory,
          {
            id: ordemId(),
            catalogKey: item.name,
            name: item.name,
            detail: item.detail,
            source: item.source || "Livro Base", spaces: item.spaces, category: item.category,
            quantity: 1,
          },
        ];
    const attacks =
      item.damage &&
      !sheet.attacks.some((entry) => entry.catalogKey === item.name)
        ? [
            ...sheet.attacks,
            {
              id: ordemId(),
              catalogKey: item.name,
              name: item.name,
              detail: item.damage,
              skill: item.skill,
            },
          ]
        : sheet.attacks;
    onPatch({ inventory, attacks });
    setAdded(item.name);
  }

  return (
    <>
      <div className="os-shop-filters">
        <CollectionBanners label="Coleções de equipamentos" value={source} onChange={value => { setSource(value); setGroup(""); }} />
        <div className="os-shop-search">
          <label>Buscar equipamento
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <span>{visible.length} {visible.length === 1 ? "item" : "itens"}</span>
        </div>
        <div className="os-shop-categories" role="group" aria-label="Categoria">
          {["", ...Object.keys(equipmentGroupIcons)].map((name) => (
            <button type="button" key={name} aria-pressed={group === name} onClick={() => setGroup(name)}>
              {name && <Icon path={equipmentGroupIcons[name]} size={.72} aria-hidden="true" />}
              {name || "Todas"}
            </button>
          ))}
        </div>
      </div>
      {featuredItem ? (
        <div className="os-equipment-browser">
          <div
            className="os-equipment-shelf"
            aria-label="Equipamentos disponíveis"
            role="group"
          >
            {visible.map((item) => (
              <button
                type="button"
                key={`${item.group}:${item.name}`}
                aria-pressed={item === featuredItem}
                onClick={() => setSelectedItem(item)}
              >
                <span className="os-equipment-tile-icon"><Icon path={equipmentIcon(item)} size={1.5} aria-hidden="true" /></span>
                <strong>{item.name}</strong>
              </button>
            ))}
          </div>
          <article className="os-equipment-preview">
            <div className="os-equipment-display">
              <Icon path={equipmentIcon(featuredItem)} size={3} aria-hidden="true" />
            </div>
            <header>
              <small>{featuredItem.group}</small>
              <h3>{featuredItem.name}</h3>
            </header>
            <dl>{featuredItem.detail.split(" · ").map((detail) => {
              const [label, ...value] = detail.split(" ");
              return <div key={label}><dt>{label}</dt><dd>{value.join(" ")}</dd></div>;
            })}</dl>
            <button
              type="button"
              aria-label={`Pegar ${featuredItem.name}`}
              onClick={() => add(featuredItem)}
            >
              Adicionar ao inventário
            </button>
            {added && <p className="os-shop-feedback" role="status">{added} adicionado ao inventário.</p>}
          </article>
        </div>
      ) : (
        <p className="os-muted">Nenhum equipamento encontrado.</p>
      )}
    </>
  );
}

const advances = {
  Combatente: { pv: 4, san: 3, pe: 2 },
  Especialista: { pv: 3, san: 4, pe: 3 },
  Ocultista: { pv: 2, san: 5, pe: 4 },
};

const powerLevels = [15, 30, 45, 60, 75, 90];
const own = (sheet, entry) =>
  sheet.abilities.some(
    (power) => power.catalogId === entry.catalogId || power.name === entry.name,
  );

function advanceProgression(sheet, next) {
  const advancement = advances[sheet.classe];
  const experience = sheet.horrorRules?.experience;
  const determination = sheet.horrorRules?.determination;
  const nextLevel = next === 99 ? 20 : next / 5;
  const resources = determination
    ? { ...sheet.resources, pd: sheet.resources.pd ?? initialDetermination(sheet) }
    : sheet.resources;

    const gains = {
      pv:
        advancement.pv +
        sheet.attributes.VIG +
        Number(sheet.origem === "Desgarrado") +
        2 *
          Number(
            sheet.abilities.some((power) => power.name === "Sangue de Ferro"),
          ),
      san: determination ? 0 : advancement.san + Number(sheet.origem === "Vítima"),
      pe:
        advancement.pe +
        sheet.attributes.PRE +
        Number(sheet.origem === "Universitário" && next % 10 === 5) +
        Number(
          sheet.abilities.some(
            (power) => power.name === "Potencial Aprimorado",
          ),
        ),
    };
    if (determination) {
      gains.pd = determinationGrowth[sheet.classe] + gains.pe - advancement.pe;
      gains.pe = 0;
    }
    return {
      ...(experience ? { level: nextLevel } : { nex: next }),
      limitePe:
        nextLevel +
        Number(sheet.origem === "Universitário"),
      resources: Object.fromEntries(
        Object.entries(resources).map(([key, value]) => [
          key,
          {
            ...value,
            max: value.max + (gains[key] ?? 0),
            current: value.current + (gains[key] ?? 0),
          },
        ]),
      ),
      abilities: [
        ...sheet.abilities,
        ...trailPowersFor(sheet)
          .filter(entry => entry.nex === next && !own(sheet, entry))
          .map((entry) => ({ ...entry, id: ordemId() })),
      ],
    };
}

function Progression({ sheet, onPatch, element, onOpenNex, operations }) {
  const [source, setSource] = useState('Todas');
  const [milestone, setMilestone] = useState(null);
  const [power, setPower] = useState(null);
  if (!operations && sheet.nex >= 50 && !element) {
    return <ElementalAffinity sheet={sheet} onPatch={onPatch} />;
  }
  const advancement = advances[sheet.classe];
  const experience = sheet.horrorRules?.experience;
  const progression = progressionNex(sheet);
  const next = progression === 95 ? 99 : progression + 5;
  const nextLevel = next === 99 ? 20 : next / 5;
  const formatProgression = value => experience ? `Nível ${value === 99 ? 20 : value / 5}` : `NEX ${value}%`;
  const valid = Boolean(
    advancement && progression >= 5 && progression <= 95 && progression % 5 === 0,
  );
  const trailPowers = trailPowersFor(sheet);
  const classPowers = powerCatalog.filter((entry) => ((entry.category === sheet.classe && entry.nex === 15) || entry.category === "Poderes gerais")
    && (source === 'Todas' || (entry.source || 'Livro Base') === source) && (!experience || entry.name !== "Transcender"));
  const milestones = powerLevels.filter((level) => level <= progression);
  const chosenLevels = new Set(
    sheet.abilities.map((power) => power.progressionLevel).filter(Boolean),
  );
  const openLevel = milestones.find((level) => !chosenLevels.has(level));
  function advance() {
    onPatch(advanceProgression(sheet, next));
  }

  const activeMilestone = trailPowers.find(entry => entry.catalogId === milestone)
    ?? [...trailPowers].reverse().find(entry => entry.nex <= progression)
    ?? trailPowers[0];
  const activePower = classPowers.find(entry => entry.catalogId === power);

  return (
    <div className="os-progression">
      <section className="os-progression-panel" aria-label="Avanço e trilha">
        <div className="os-work-heading">
          <div>
            <h3>{formatProgression(experience ? progression : sheet.nex)}</h3>
            {experience && <p>NEX {sheet.nex}%</p>}
            <p>
              {classes[sheet.classe]
                ? sheet.classe
                : "Defina a classe no modo de edição."}
            </p>
          </div>
          {valid && (
            <button type="button" onClick={advance}>
              {experience ? `Avançar para o nível ${nextLevel}` : `Avançar para ${next}%`}
            </button>
          )}
        </div>
        <progress className="os-nex-progress" value={progression} max={99} aria-label={experience ? "Progresso de nível" : "Progresso de NEX"} />
        {progression >= 10 && advancement && <TrailPicker sheet={sheet} onPatch={onPatch} />}
        {progression < 10 && (
          <p className="os-muted">A escolha de trilha abre em {formatProgression(10)}.</p>
        )}
        {activeMilestone && (
          <>
            <div className="os-milestone-map" role="group" aria-label="Marcos da trilha">
              {trailPowers.map(entry => (
                <button type="button" key={entry.catalogId}
                  aria-pressed={entry === activeMilestone}
                  data-reached={entry.nex <= progression}
                  onClick={() => setMilestone(entry.catalogId)}>
                  <span>{experience ? formatProgression(entry.nex) : `${entry.nex}%`}</span>
                  {entry.name}
                </button>
              ))}
            </div>
            <article className="os-progression-reading">
              <small>{own(sheet, activeMilestone) ? "Adquirido" : formatProgression(activeMilestone.nex)}</small>
              <h4>{activeMilestone.name}</h4>
              <p>{activeMilestone.detail}</p>
              {activeMilestone.nex <= progression && !own(sheet, activeMilestone) && (
                <button type="button" onClick={() => onPatch({
                  abilities: [...sheet.abilities, { ...activeMilestone, id: ordemId() }],
                })}>Aprender</button>
              )}
            </article>
          </>
        )}
      </section>
      {!operations && <div className="os-progression-symbol">
        <img src="/ordem-salas/transcendencia.png" alt="Selo de Transcendência" />
        {element && <ElementSymbol element={element.key} />}
      </div>}
      <section className="os-progression-panel os-progression-powers" aria-label="Poderes de classe">
        {!operations && <ElementalAffinity sheet={sheet} element={element} onPatch={onPatch} onOpenNex={onOpenNex} />}
        {openLevel ? (
          <>
            <header className="os-power-deck-heading"><h3>Poder de classe</h3><span>{formatProgression(openLevel)}</span></header>
            <CollectionBanners label="Coleções de poderes de classe" value={source}
              onChange={value => { setSource(value); setPower(null); }} />
            {!classPowers.length && <p className="os-muted">Nenhum poder de classe nesta coleção.</p>}
            {activePower ? (
              <article className="os-progression-reading">
                <button type="button" onClick={() => setPower(null)}>← Ver cartas</button>
                <h4>{activePower.name}</h4>
                <p>{activePower.detail}</p>
                <button type="button" disabled={own(sheet, activePower)} onClick={() => {
                  onPatch({ abilities: [...sheet.abilities, {
                    ...activePower, id: ordemId(), progressionLevel: openLevel,
                  }] });
                  setPower(null);
                }}>{own(sheet, activePower) ? "Adquirido" : "Aprender"}</button>
              </article>
            ) : (
              <div className="os-power-deck">
                {classPowers.map(entry => {
                  const acquired = own(sheet, entry);
                  return <button type="button" key={entry.catalogId} onClick={() => setPower(entry.catalogId)}>
                    <Icon path={acquired ? mdiCheck : mdiDiamondOutline} size={.7} className="os-power-deck-mark" aria-hidden="true" />
                    <span className="os-power-deck-label"><strong>{entry.name}</strong>{entry.tag === "Geral" && <small>Geral</small>}{acquired && <small>Adquirido</small>}</span>
                    <Icon path={mdiChevronRight} size={.65} aria-hidden="true" />
                  </button>;
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <h3>Poderes de classe</h3>
            <p className="os-muted">Nenhuma escolha disponível {experience ? "neste nível" : "neste NEX"}.</p>
          </>
        )}
      </section>
    </div>
  );
}

export default function OrdemRooms({
  sheet,
  onPatch,
  renderPowers,
  renderRituals,
  entry,
}) {
  const [room, setRoom] = useState(entry?.room ?? "");
  const [agatha, setAgatha] = useState(
    entry?.catalog === "Poderes" ? "Poderes Paranormais" : "Rituais",
  );
  const [nexChoice, setNexChoice] = useState(null);
  const [returnToAgatha, setReturnToAgatha] = useState(false);
  function openAffinityFromAgatha() {
    setReturnToAgatha(true);
    setRoom("transcendencia");
  }
  function patchProgression(changes) {
    onPatch(changes);
    if (returnToAgatha && (changes.afinidade || changes.afinidadeAtiva)) {
      setReturnToAgatha(false);
      setRoom("agatha");
    }
  }
  const openNex = () => { setNexChoice(null); setAgatha("Poderes Paranormais"); setRoom("agatha"); };
  function chooseNexPower(power) {
    const used = sheet.nexTranscendence ?? [];
    if (nexChoice == null || sheet.nex < nexChoice || used.includes(nexChoice)) return;
    onPatch({
      nexTranscendence: [...used, nexChoice],
      abilities: [...sheet.abilities, { ...power, id: ordemId(), transcendenceNex: nexChoice }],
      ...(sheet.nex >= 50 && sheet.afinidadeAtiva === false ? { afinidadeAtiva: true } : {}),
    });
    openNex();
  }
  const selected = rooms.find((entry) => entry.id === room);
  const survivor = isSurvivor(sheet);
  const experience = sheet.horrorRules?.experience || survivor;
  const operations = room === "transcendencia" && experience && !returnToAgatha;
  const title = operations ? "Sala de Operações" : selected?.title;
  const element = !operations && ["transcendencia", "agatha"].includes(room) && sheet.nex >= 50 ? affinityElements[sheet.afinidade] : undefined;
  if (!selected)
    return (
      <section className="os-rooms-hub" aria-label="Salas da Ordem">
        <h2>Salas da Ordem</h2>
        <div className="os-room-list">
          {rooms.map((entry) => (
            <button
              type="button"
              key={entry.id}
              className={`os-room-card os-room-${entry.id}`}
              onClick={() => setRoom(entry.id)}
            >
              <img src={experience && entry.id === "transcendencia" ? "/ordem-salas/verissimo.png" : `/ordem-salas/${entry.id}.png`} alt="" />
              <span>
                <strong>{experience && entry.id === "transcendencia" ? "Sala de Operações" : entry.title}</strong>
                <small>{experience && entry.id === "transcendencia" ? (survivor ? "Estágios e trilhas de Sobrevivente" : "Nível, trilhas e habilidades de classe") : entry.description}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
    );
  return (
    <section
      className="os-room-stage"
      data-room={room}
      data-operations={operations || undefined}
      data-affinity={element?.key}
      style={element ? { "--room-accent": element.accent, "--room-glow": element.glow } : undefined}
      aria-label={title}
    >
      {room === "transcendencia" && !returnToAgatha && (
        <img className="os-room-scenery os-verissimo-scenery" src="/ordem-salas/verissimo.png" alt="" />
      )}
      {!operations && (element || (room === "transcendencia" && sheet.nex >= 50)) && (
        <div className={`os-affinity-backdrops${element ? " os-affinity-backdrop-connected" : ""}`} aria-hidden="true">
          {(element ? [element] : Object.values(affinityElements)).map(({ key }) => (
            <div key={key} data-element={key} style={{
              "--affinity-texture": room === "agatha" ? elementBackdrop(key) : `url("/ordem-texturas/${key}.jpg")`,
              "--affinity-sigil": key === "conhecimento" ? 'url("/ordem-texturas/alfabeto-conhecimento.webp")' : `url("/ordem-elementos/${key}.png")`,
              "--affinity-blood-sea": key === "sangue" ? 'url("/ordem-texturas/mar-de-sangue.gif")' : undefined,
            }}>
              {key === "conhecimento" && <div className="os-affinity-glyphs"><i /><i /><i /></div>}
            </div>
          ))}
        </div>
      )}
      {room !== "transcendencia" && !element && <img
        className="os-room-scenery"
        src={
          room === "agatha"
            ? "/ordem-salas/agatha-cenario.jpg"
            : `/ordem-salas/${room}.png`
        }
        alt=""
      />}
      <div className="os-room-content">
        <button
          type="button"
          className="os-room-back"
          onClick={() => {
            setRoom("");
            setAgatha("Rituais");
            setNexChoice(null);
            setReturnToAgatha(false);
          }}
        >
          ← Todas as salas
        </button>
        <h2>{title}</h2>
        <div className="os-room-controls">
          {room === "ivete" && <Equipment sheet={sheet} onPatch={onPatch} />}
          {operations && survivor && <SurvivorProgression key={survivorStage(sheet)} sheet={sheet} onPatch={onPatch} />}
          {room === "transcendencia" && !(operations && survivor) && (
            <Progression sheet={sheet} onPatch={patchProgression} element={element} onOpenNex={openNex} operations={operations} />
          )}
          {room === "agatha" && (
            <div className="os-progression os-agatha-layout">
              <NexTranscendence sheet={sheet} element={element} onPatch={onPatch}
                onChoosePower={level => { setNexChoice(level); setAgatha("Poderes Paranormais"); }}
                onOpenAffinity={openAffinityFromAgatha} />
              <div className="os-agatha-seal">
                <div className="os-progression-symbol">
                  <img src="/ordem-salas/transcendencia.png" alt="Selo de Transcendência" />
                  {element && <ElementSymbol element={element.key} />}
                </div>
                <img className="os-agatha-portrait" src="/ordem-salas/agatha-retrato.png" alt="Agatha" />
              </div>
              <section className="os-progression-panel os-agatha-catalog" aria-label="Catálogo da Agatha">
              <nav className="os-room-tabs" aria-label="Catálogos da Agatha">
                {["Rituais", "Poderes Paranormais"].map((name) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={agatha === name}
                    onClick={() => { setNexChoice(null); setAgatha(name); }}
                  >
                    {name}
                  </button>
                ))}
              </nav>
              <div className="os-agatha-catalog-body" key={agatha} tabIndex={0} aria-label={agatha}>
              {agatha === "Rituais" ? renderRituals() : <>
                  {nexChoice != null && <div className="os-work-heading">
                    <p>Escolha o poder do ritual de conexão de NEX {nexChoice}%.</p>
                    <button type="button" onClick={openNex}>Cancelar escolha</button>
                  </div>}
                  {renderPowers(nexChoice == null ? undefined : chooseNexPower, nexChoice)}
                </>}
              </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
