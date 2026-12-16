import PlayerEntry from '../tabletop/PlayerEntry';
import { darknessTabletopEnabled, playerTabletopUrl } from '../tabletop/entry';
import TraumaIntegrity from "../components/espiral/TraumaIntegrity";
import {
  isIntegrityCritical,
  TRAUMA_REGIONS,
  traumaCount,
} from "../utils/integrityTraumas";
import {
  compareOppositionTotal,
  oppositionSummary,
  rollOppositionSide,
} from "../utils/opposition";
import OppositionSkills from "../components/espiral/OppositionSkills";
import {
  SKILLS,
  skillState,
  consumeSkill,
  applyDomain,
} from "../utils/oppositionSkills";
import OppositionRoll from "../components/espiral/OppositionRoll";

import { pressureModifier, settlePressure } from "../utils/pressureEffects";
import AttributeSymbolLinks from "../components/espiral/AttributeSymbolLinks";
import ProtocolLogo from "../components/ui/ProtocolLogo";
import Relationships from "../components/espiral/Relationships";
import EspiralHealing from "../components/espiral/EspiralHealing";
import CharacterStory from "../components/espiral/CharacterStory";
import SheetThemeGallery, {
  PortraitThemeBackdrop,
} from "../components/espiral/SheetThemeGallery";
import {
  sheetTheme,
  applySheetTheme,
  prideThemeStyle,
  portraitPlacementStyle,
  sheetThemeSurface,
} from "../data/sheetThemes";
import PavorControls, {
  pavorColorsStyle,
} from "../components/espiral/PavorControls";
import DarknessColorPicker from "../components/ui/DarknessColorPicker";
import PavorPortrait from "../components/espiral/PavorPortrait";
import AdaptacaoDarkness from "../components/adaptacao/AdaptacaoDarkness";
import { darknessAbilityName } from "../utils/darknessAbilityName";
import SanityMeter from "../components/espiral/SanityMeter";
import ProtocolMindEffects, {
  protocolMindState,
} from "../components/espiral/ProtocolMindEffects";
import ProtocolRollResult from "../components/espiral/ProtocolRollResult";
import {
  isProtocolSheet,
  applyPavor,
  protocolDefenses,
  occupationTraining,
  protocolPool,
  resolveProtocolRoll,
  PROTOCOL_DIFFICULTIES,
} from "../data/protocoloDarkness";
import WeaponAmmoEditor from "../components/espiral/WeaponAmmoEditor";
import { SheetSurvival } from "../components/campanha/SurvivalIndicators";
import useSheetAmmoEnabled from "../hooks/useSheetAmmoEnabled";
import RefazerFicha from "../components/jogador/RefazerFicha";
import { buscarFichaEspiral, salvarFichaEspiral } from "../services/espiralApi";
import NumberInput from "../components/ui/NumberInput";
import EspiralDice, {
  EspiralDie,
  EspiralDiceInput,
} from "../components/espiral/EspiralDice";
import PlayerPageLink from "../components/jogador/PlayerPageLink";
import EspiralDamage, {
  InjuryRecord,
} from "../components/espiral/EspiralDamage";
import EspiralDamageResult from "../components/espiral/EspiralDamageResult";
import { INJURY_EFFECTS } from "../utils/espiralInjuries";

import AnimatedTokenImage from "../components/tokens/AnimatedTokenImage";
import { externalizarImagens } from "../services/mediaStorage";
import SceneDifficultySelector from "../components/tabletop/SceneDifficultySelector";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@mdi/react";
import {
  mdiAccountCircleOutline,
  mdiPencilOutline,
  mdiDiceMultipleOutline,
  mdiStoreOutline,
  mdiAutoFix,
  mdiDownload,
  mdiHeartPulse,
  mdiRunFast,
  mdiShieldOutline,
  mdiShieldHalfFull,
} from "@mdi/js";
import {
  ATTRIBUTES,
  RESOURCES,
  GRADES,
  VERTENTES,
  VERTENTE_HABILIDADES,
  TEMA_PADRAO_ESPIRAL,
  freshSheet,
  normalizarFichaEspiral,
  integrityMax,
  creationWarnings,
  parseDiceFormula,
  resolveRoll,
} from "../data/espiral";
import "../styles/FichaEspiral.css";
import "../styles/InventarioEspiral.css";
import "../styles/FichaEspiralResponsive.css";
import "../styles/EmbeddedCharacterSheet.css";
import "../styles/AttributeEmergence.css";
import "../styles/SurvivalInjuryDie.css";
import "../styles/PortraitDossier.css";
import "../styles/PortraitRoll.css";
import {
  compressProfileImage,
  prepareTokenImage,
} from "../services/imageCompression";
import { buscarPersonagem } from "../services/personagemApi";
import { obterIconeItem } from "../utils/itemIcons";
import AdaptacaoEspiral from "../components/adaptacao/AdaptacaoEspiral";
import {
  selecionarDialogo,
  solicitarDialogo,
} from "../components/ui/DialogoGlobal";
import {
  niveisHabilidade,
  CUSTOS_ESPERANCA_HABILIDADES,
  HABILIDADES_ESPIRAL,
} from "../data/habilidadesEspiral";
import { CATALOGO_ESPIRAL } from "../data/catalogoEspiral";

import { sheetTabletopCampaigns } from "../services/sheetTabletopCampaigns";
import {
  hasEspiralToken,
  MISSING_ESPIRAL_TOKEN,
  espiralTabletopUrl,
} from "../utils/espiralTabletop";
const clamp = (value, max) => Math.max(0, Math.min(max, Number(value) || 0));
const randomDie = (sides) => {
  if (!window.crypto?.getRandomValues)
    return Math.floor(Math.random() * sides) + 1;
  const a = new Uint32Array(1);
  const limit = Math.floor(4294967296 / sides) * sides;
  do {
    window.crypto.getRandomValues(a);
  } while (a[0] >= limit);
  return (a[0] % sides) + 1;
};
const DieGlyph = ({ sides, label = true }) => (
  <i
    className={`es-die-glyph die-d${sides}`}
    data-sides={sides}
    aria-label={label ? `Dado de ${sides} faces` : undefined}
    title={label ? `Dado de ${sides} faces` : undefined}
  />
);
const uniqueId = () =>
  window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const INVENTORY_CATEGORY_NAMES = {
  armas: "Arma",
  protecoes: "Proteção",
  medicina: "Medicina",
  investigacao: "Investigação",
  tecnica: "Técnica",
  sobrevivencia: "Sobrevivência",
  tecnologia: "Tecnologia",
  infiltracao: "Infiltração",
  comunicacao: "Comunicação",
  visao: "Visão",
  ambiental: "Proteção ambiental",
};
const inventoryCategoryName = (category, fallback = "Equipamento") =>
  INVENTORY_CATEGORY_NAMES[category] || fallback;
const catalogInventoryItem = (name) =>
  CATALOGO_ESPIRAL.find((item) => item.name === name) || {};
function InventoryIcon({ item, size = 1.45 }) {
  const icon = obterIconeItem({
    nome: item.name,
    categoria: item.category || item.kind,
    tipo: item.kind,
    detalhes: item.description,
  });
  const isImage =
    typeof icon === "string" &&
    (icon.includes(".svg") || icon.startsWith("data:image"));
  return isImage ? (
    <img src={icon} alt="" aria-hidden="true" />
  ) : (
    <Icon path={icon} size={size} aria-hidden="true" />
  );
}
const storedEspiralSheet = (id) => {
  try {
    const current = JSON.parse(localStorage.getItem(`espiral:sheet:v1:${id}`));
    if (current?.version === 1)
      return normalizarFichaEspiral({ ...freshSheet(), ...current });
    const previous = JSON.parse(
      localStorage.getItem(`espiral:sheet:v1:darkness-${id}`),
    );
    if (previous?.version === 1)
      return normalizarFichaEspiral({ ...freshSheet(), ...previous });
  } catch {}
  return null;
};
const isUnlinkedBlankSheet = (sheet) =>
  !sheet?.migratedFrom &&
  !sheet?.name &&
  !sheet?.profileImage &&
  !sheet?.tabletopTokenImage &&
  !sheet?.occupation &&
  !sheet?.player &&
  !sheet?.inventory &&
  !(sheet?.inventoryItems || []).length &&
  !(sheet?.weapons || []).some(item => item.id !== "desarmado") &&
  !(sheet?.protections || []).length &&
  !Object.keys(sheet?.oppositionSkills || {}).length &&
  !sheet?.abilities &&
  !sheet?.backgroundDescription &&
  !sheet?.backgroundHistory &&
  !sheet?.backgroundConnections &&
  !(sheet?.injuries || []).length &&
  Object.entries(sheet?.resources || {}).every(
    ([name, grade]) =>
      Number(grade) <=
      (["Controle Mental", "Propósito"].includes(name) ? 1 : 0),
  );
const legacyImportsInProgress = new Set();
function Spiral({
  small = false,
  className = "",
  symbolSrc = "/simbolo-darkness.png",
}) {
  return (
    <img
      className={`${small ? "es-mark" : "es-spiral"} pd-darkness-symbol ${className}`}
      src={symbolSrc}
      alt=""
      aria-hidden="true"
    />
  );
}
function Field({ label, value, onChange, ...props }) {
  const Input = props.type === "number" ? NumberInput : "input";
  return (
    <label className="es-field">
      <span>{label}</span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </label>
  );
}
function Counter({ label, value, max, onChange }) {
  return (
    <div className="es-counter">
      <button
        aria-label={`Diminuir ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <NumberInput
        hideArrows
        aria-label={typeof label === "string" ? label : "Bônus / penalidade"}
        type="number"
        min="0"
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(e.target.value, max))}
      />
      <button
        aria-label={`Aumentar ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
function SectionTitle({ number, title, aside, children }) {
  return (
    <div className="es-section-title">
      <h2>
        <span>{number}</span>
        {title}
      </h2>
      {aside && <span>{aside}</span>}
      {children}
    </div>
  );
}
const BODY_REGIONS = [
  "Cabeça",
  "Torso",
  "Braço esquerdo",
  "Braço direito",
  "Perna esquerda",
  "Perna direita",
];
const injuryLevel = {
  Superficial: 1,
  Moderada: 2,
  Grave: 3,
  Crítica: 3,
  "Catastrófica / Fatal": 4,
  Catastrófica: 4,
  Fatal: 4,
};
function BodyMap({ injuries, protections, selectedRegion, onSelect }) {
  const levelFor = (region) =>
    Math.max(
      0,
      ...injuries
        .filter((injury) => injury.region === region)
        .map((injury) => injuryLevel[injury.severity] || 0),
    );
  const normalizeRegion = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const protectionsFor = (region) => {
    const target = normalizeRegion(region);
    return protections.filter((protection) => {
      const protectedRegions = normalizeRegion(protection.region);
      if (target.includes("cabeca")) return protectedRegions.includes("cabeca");
      if (target.includes("torso")) return protectedRegions.includes("torso");
      if (target.includes("braco")) return protectedRegions.includes("braco");
      if (target.includes("perna")) return protectedRegions.includes("perna");
      return false;
    });
  };
  const protectionMarks = (region, x, y, textAnchor = "middle") => {
    const equipped = protectionsFor(region);
    if (!equipped.length) return null;
    return (
      <g
        className="es-body-protection-marks"
        aria-label={`Proteções de ${region}`}
      >
        {equipped.map((protection, index) => (
          <text
            key={protection.id || `${region}-${protection.name}-${index}`}
            x={x}
            y={y + index * 19}
            textAnchor={textAnchor}
          >
            <title>{protection.name || "Proteção"}</title>
            PROT {protection.value || "0"}
          </text>
        ))}
      </g>
    );
  };
  const part = (region, shape, labelX, labelY) => (
    <g
      key={region}
      className={`es-body-part level-${levelFor(region)} ${selectedRegion === region ? "selected" : ""}`}
      role="button"
      tabIndex="0"
      aria-label={`Selecionar ${region}${levelFor(region) ? ", lesionado" : ", saudável"}`}
      onClick={() => onSelect(region)}
      onKeyDown={(event) =>
        (event.key === "Enter" || event.key === " ") && onSelect(region)
      }
    >
      {shape}
      <text x={labelX} y={labelY}>
        {region.replace(" esquerdo", " esq.").replace(" direito", " dir.")}
      </text>
    </g>
  );
  return (
    <div className="es-body-map">
      <div className="es-body-map-heading">
        <span>MAPA CORPORAL</span>
        <small>Clique em uma região para registrar uma lesão</small>
      </div>
      <svg
        viewBox="-95 -22 520 594"
        role="img"
        aria-label="Mapa corporal interativo com regiões de lesão"
      >
        {part(
          "Cabeça",
          <ellipse
            className="es-body-shape"
            cx="165"
            cy="58"
            rx="31"
            ry="42"
          />,
          165,
          18,
        )}
        {part(
          "Torso",
          <path
            className="es-body-shape"
            d="M130 104 Q112 113 108 155 L113 292 Q122 337 165 350 Q208 337 217 292 L222 155 Q218 113 200 104 Q165 120 130 104Z"
          />,
          165,
          220,
        )}
        {part(
          "Braço esquerdo",
          <path
            className="es-body-shape"
            d="M119 122 Q98 126 91 156 L73 279 Q70 317 87 345 L103 338 L96 278 L113 178 L130 145Z"
          />,
          48,
          238,
        )}
        {part(
          "Braço direito",
          <path
            className="es-body-shape"
            d="M211 122 Q232 126 239 156 L257 279 Q260 317 243 345 L227 338 L234 278 L217 178 L200 145Z"
          />,
          282,
          238,
        )}
        {part(
          "Perna esquerda",
          <path
            className="es-body-shape"
            d="M130 337 Q119 365 121 425 L126 508 Q127 528 148 529 L158 523 L151 502 L157 414 L164 356Z"
          />,
          88,
          428,
        )}
        {part(
          "Perna direita",
          <path
            className="es-body-shape"
            d="M200 337 Q211 365 209 425 L204 508 Q203 528 182 529 L172 523 L179 502 L173 414 L166 356Z"
          />,
          242,
          428,
        )}
        {protectionMarks("Cabeça", 165, 2)}
        {protectionMarks("Torso", 165, 252)}
        {protectionMarks("Braço esquerdo", 65, 176, "end")}
        {protectionMarks("Braço direito", 265, 176, "start")}
        {protectionMarks("Perna esquerda", 115, 420, "end")}
        {protectionMarks("Perna direita", 215, 420, "start")}
      </svg>
      <div
        className="es-body-protection-summary"
        aria-label="Proteções equipadas"
      >
        <span>PROTEÇÕES EQUIPADAS</span>
        {protections.length ? (
          protections.map((protection, index) => (
            <div key={protection.id || `${protection.name}-${index}`}>
              <strong>{protection.name || "Proteção"}</strong>
              <small>
                {protection.region || "Região não informada"} · PROT{" "}
                {protection.value || "0"}
              </small>
            </div>
          ))
        ) : (
          <small>Nenhuma proteção equipada.</small>
        )}
      </div>
      <div className="es-body-legend">
        <span>
          <i className="healthy" />
          Saudável
        </span>
        <span>
          <i className="moderate" />
          Moderada
        </span>
        <span>
          <i className="severe" />
          Grave / crítica
        </span>
        <span>
          <i className="fatal" />
          Catastrófica / fatal
        </span>
      </div>
    </div>
  );
}

export default function FichaEspiral({
  campaign = undefined,
  tabletopAccessError = "",
  sheetId = null,
  embedded = false,
  scene = null,
  sceneEnemies = [],
  rollContext = null,
  difficultyLocked = false,
  onRollContextChange,
  onSheetChange,
  onRoll,
}) {
  const idFromUrl =
    sheetId || new URLSearchParams(window.location.search).get("ficha");
  const id = idFromUrl || "principal";
  const storageKey = `espiral:sheet:v1:${id}`;
  const [initialStoredSheet] = useState(() => storedEspiralSheet(id));
  const [sheet, setSheet] = useState(() => initialStoredSheet || freshSheet());
  const needsRemoteSheet = Boolean(idFromUrl && (!initialStoredSheet || isUnlinkedBlankSheet(initialStoredSheet)));
  const protocol = isProtocolSheet(sheet);
  const headerRef = useRef(null);
  const [widePortrait, setWidePortrait] = useState(false);
  useEffect(() => {
    if (!protocol || embedded || !window.matchMedia) return;
    const desktop = window.matchMedia("(min-width: 1101px)");
    const syncWidth = () => setWidePortrait(desktop.matches);
    syncWidth();
    desktop.addEventListener?.("change", syncWidth);
    const header = headerRef.current;
    const observer =
      typeof ResizeObserver === "function" && header
        ? new ResizeObserver(() => {
            header.parentElement?.style.setProperty(
              "--dossier-header",
              header.offsetHeight + "px",
            );
          })
        : null;
    observer?.observe(header);
    return () => {
      desktop.removeEventListener?.("change", syncWidth);
      observer?.disconnect();
    };
  }, [protocol, embedded]);
  const showBody =
    protocol &&
    !embedded &&
    Boolean(sheet.tabletopTokenImage) &&
    (!sheet.profileImage || sheet.portraitSource === "body");
  const portraitFocus = Math.max(0, Math.min(100, sheet.portraitFocus ?? 76));
  const portraitZoom = Math.max(100, Math.min(160, sheet.portraitZoom ?? 120));
  const [oppositionRequest, setOppositionRequest] = useState(null);
  const portraitTheme = sheetTheme(sheet.themePreset, sheet.customPrideFlag);
  const [darknessAdaptation, setDarknessAdaptation] = useState(false);
  const mindState = protocolMindState(sheet.sanity, sheet.hope);
  const [occupationBonusActive, setOccupationBonusActive] = useState(false);
  const sheetSnapshotRef = useRef(sheet);
  sheetSnapshotRef.current = sheet;
  const [remoteReady, setRemoteReady] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const remoteSnapshot = useRef(null);
  useEffect(() => {
    let active = true;
    setRemoteReady(false);
    setLoadFailed(false);
    const beforeLoad = JSON.stringify(sheetSnapshotRef.current);
    buscarFichaEspiral(id)
      .then((remote) => {
        if (
          !active ||
          JSON.stringify(sheetSnapshotRef.current) !== beforeLoad ||
          (!needsRemoteSheet && localStorage.getItem(`espiral:pending:${id}`))
        )
          return;
        if (!remote) {
          if (needsRemoteSheet && id.startsWith("darkness-")) setLoadFailed(true);
          return;
        }
        remoteSnapshot.current = JSON.stringify(remote);
        setSheet(remote);
        if (needsRemoteSheet) {
          try {
            localStorage.removeItem(`espiral:pending:${id}`);
          } catch { /* A ficha remota funciona sem acesso ao cache. */ }
        }
      })
      .catch(() => {
        if (active && needsRemoteSheet && id.startsWith("darkness-")) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setRemoteReady(true);
      });
    return () => {
      active = false;
    };
  }, [id, loadAttempt, needsRemoteSheet]);
  const [adaptacaoPendente, setAdaptacaoPendente] = useState(null);
  const [saveState, setSaveState] = useState("Salvando…");
  const [tab, setTab] = useState("Visão geral");
  const [themeColorField, setThemeColorField] = useState("primaria");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState("attributes");
  const [selectedInventoryKey, setSelectedInventoryKey] = useState(null);
  const [editing, setEditing] = useState(false);
  const [attribute, setAttribute] = useState("sentido");
  const [temporaryAttributeDice, setTemporaryAttributeDice] = useState({});
  const [resource, setResource] = useState("Investigação");
  const [manualDifficulty, setDifficulty] = useState(
    isProtocolSheet(initialStoredSheet) ? 1 : 4,
  );
  const contextDifficulty = rollContext?.value;
  const rawDifficulty =
    difficultyLocked && contextDifficulty != null
      ? Number(contextDifficulty)
      : manualDifficulty;
  const difficulty = protocol
    ? Math.max(1, Math.min(5, Math.floor(Number(rawDifficulty) || 1)))
    : rawDifficulty;
  const contextId = rollContext?.id;
  useEffect(() => {
    if (contextDifficulty != null) setDifficulty(contextDifficulty);
  }, [contextId, contextDifficulty]);
  const [modifier, setModifier] = useState(0);
  const [extraDiceCount, setExtraDiceCount] = useState(0);
  const [extraDiceSides, setExtraDiceSides] = useState(6);
  const [useRelationshipBonus, setUseRelationshipBonus] = useState(true);
  const [history, setHistory] = useState([]);
  const highlightedAttribute = widePortrait
    ? (history.find((result) => ATTRIBUTES[result.attribute])?.attribute ??
      attribute)
    : attribute;
  const [rolling, setRolling] = useState(false);
  const lastSharedRoll = useRef(null);
  useEffect(() => {
    const latest = history[0];
    if (!latest || lastSharedRoll.current === latest) return;
    lastSharedRoll.current = latest;
    onRoll?.(latest, sheet.name || "Jogador");
  }, [history, onRoll, sheet.name]);
  const dossier = protocol && !embedded;
  const [railHost, setRailHost] = useState(null);
  const [rollHost, setRollHost] = useState(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [resourceToRoll, setResourceToRoll] = useState(null);
  const preparing = protocol && (oppositionRequest?.label || resourceToRoll);
  const portraitPhase = dossier && (preparing ? "prepare" : resultOpen && history[0] ? "result" : null);

  function placeRoll(content) {
    if (!dossier) return content;
    return rollHost && createPortal(content, rollHost);
  }
  function prepareRoll(request) {
    setResultOpen(false);
    setOppositionRequest(request);
  }
  function showRollResult() {
    setOppositionRequest(null);
    setResourceToRoll(null);
    setResultOpen(true);
  }
  useEffect(() => {
    if (!portraitPhase || !rollHost) return;
    const panel = rollHost.querySelector("[data-roll-panel]");
    panel?.focus({ preventScroll: true });
    rollHost.scrollIntoView?.({ block: "nearest" });
  }, [portraitPhase, rollHost, preparing]);
  const [attributeToRoll, setAttributeToRoll] = useState("sentido");
  const [customFormula, setCustomFormula] = useState("1d20");
  const [formulaError, setFormulaError] = useState("");
  const [region, setRegion] = useState("Torso");
  const [arsenalOpen, setArsenalOpen] = useState(true);
  const [selectedWeapon, setSelectedWeapon] = useState(null);
  const [weaponPage, setWeaponPage] = useState(0);
  const [selectedProtection, setSelectedProtection] = useState(null);
  const [severity, setSeverity] = useState("Moderada");
  const [injuryNote, setInjuryNote] = useState("");
  const [injuryMode, setInjuryMode] = useState("damage");
  const [injuryPanelOpen, setInjuryPanelOpen] = useState(false);
  const fileInput = useRef(null);
  const profileInput = useRef(null);
  const tabletopTokenInput = useRef(null);
  const [tokenUploading, setTokenUploading] = useState(false);
  const [tokenUploadStatus, setTokenUploadStatus] = useState("");
  const [notice, setNotice] = useState("");
  const [tabletopOpen, setTabletopOpen] = useState(false);
  const [darknessSelected, selectDarknessTabletop] = useState(false);
  const [tabletopCampaigns, setTabletopCampaigns] = useState([]);
  const [tabletopLoading, setTabletopLoading] = useState(false);
  const [tabletopError, setTabletopError] = useState(tabletopAccessError);
  const maximum = integrityMax(sheet.attributes.pulso, sheet.integrityTable);
  const fichaDarkness =
    sheet.migratedFrom === "darkness"
      ? sheet.migratedFromId ||
        (id.startsWith("darkness-") ? id.slice("darkness-".length) : "")
      : "";
  const budget = creationWarnings(sheet);
  const defense = sheet.attributes.sentido + 2;
  const protocolDefense = protocolDefenses(sheet.attributes);
  const integrityCritical = protocol
    ? isIntegrityCritical(sheet)
    : Number(sheet.integrity) === 0;
  const totalTraumas = protocol
    ? TRAUMA_REGIONS.reduce((sum, part) => sum + traumaCount(sheet, part), 0)
    : 0;
  const defenseDieSides = sheet.attributes.sentido * 2 + 2;
  const contarBalas = useSheetAmmoEnabled(`espiral:${id}`, campaign);
  const weapons = Array.isArray(sheet.weapons) ? sheet.weapons : [];
  const weaponPages = Math.max(1, Math.ceil(weapons.length / 2));
  const currentWeaponPage = Math.min(weaponPage, weaponPages - 1);
  const visibleWeapons = protocol
    ? weapons.slice(currentWeaponPage * 2, currentWeaponPage * 2 + 2)
    : weapons;
  const protections = Array.isArray(sheet.protections) ? sheet.protections : [];
  const temporaryBonusesFor = (resourceName, source = sheet) =>
    Array.isArray(source.temporaryResources?.[resourceName])
      ? source.temporaryResources[resourceName].filter(
          (bonus) =>
            Number.isInteger(bonus?.rollsRemaining) && bonus.rollsRemaining > 0,
        )
      : [];
  const temporaryGradeFor = (resourceName, source = sheet) =>
    temporaryBonusesFor(resourceName, source).length;
  const acquiredAbilities = Array.isArray(sheet.evolution?.abilities)
    ? sheet.evolution.abilities
    : [];
  const vertenteAbility =
    VERTENTE_HABILIDADES[sheet.vertente] || VERTENTE_HABILIDADES.Metódica;
  const vertenteLevel =
    sheet.evolution?.vertente?.nome === sheet.vertente
      ? Math.max(1, Math.min(3, Number(sheet.evolution?.vertente?.nivel) || 1))
      : 1;
  const update = (key, value) =>
    setSheet((previous) => ({ ...previous, [key]: value }));
  const atualizarTemaFicha = (campo, valor) =>
    setSheet((previous) => ({
      ...previous,
      temaFicha: {
        ...TEMA_PADRAO_ESPIRAL,
        ...(previous.temaFicha || {}),
        [campo]: valor,
      },
    }));
  const restaurarTemaPadrao = () =>
    setSheet((previous) =>
      protocol
        ? applySheetTheme(previous, "darkness")
        : { ...previous, temaFicha: { ...TEMA_PADRAO_ESPIRAL } },
    );
  const restaurarCorPadrao = (campo) =>
    atualizarTemaFicha(campo, TEMA_PADRAO_ESPIRAL[campo]);
  const abrirSistemaAnterior = () => {
    window.location.href = fichaDarkness
      ? `/?sistema=darkness&ficha=${encodeURIComponent(fichaDarkness)}&senha=${encodeURIComponent(fichaDarkness)}`
      : "/?sistema=darkness";
  };
  useEffect(() => {
    if (
      !remoteReady ||
      loadFailed ||
      (sheet.name && !isUnlinkedBlankSheet(sheet)) ||
      !needsRemoteSheet ||
      legacyImportsInProgress.has(id)
    )
      return undefined;
    legacyImportsInProgress.add(id);
    const importarDarkness = async () => {
      let legacyCharacter = null;
      try {
        legacyCharacter = await buscarPersonagem(id);
      } catch {
        try {
          legacyCharacter = JSON.parse(
            localStorage.getItem(`fichaRPG_personagem_${id}`),
          );
        } catch {}
      }
      if (!legacyCharacter) {
        legacyImportsInProgress.delete(id);
        return;
      }
      const hasLegacyData =
        legacyCharacter.nome ||
        Object.values(legacyCharacter.atributos || {}).some(
          (value) => Number(value) > 0,
        ) ||
        (legacyCharacter.inventario || []).length > 0;
      if (!hasLegacyData) {
        legacyImportsInProgress.delete(id);
        return;
      }
      setAdaptacaoPendente({ ...legacyCharacter, fichaId: id });
    };
    importarDarkness();
  }, [id, needsRemoteSheet, remoteReady, loadFailed]);
  useEffect(() => {
    if (adaptacaoPendente || (needsRemoteSheet && isUnlinkedBlankSheet(sheet))) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(sheet));
      setSaveState("Salvo neste dispositivo");
      onSheetChange?.(id, sheet);
    } catch {
      setSaveState(
        remoteSnapshot.current === JSON.stringify(sheet)
          ? "Salvo no servidor · armazenamento local cheio"
          : "Sem cópia local · aguardando sincronização",
      );
    }
  }, [sheet, storageKey, id, onSheetChange, adaptacaoPendente, needsRemoteSheet]);
  useEffect(() => {
    if (!remoteReady || adaptacaoPendente || !sheet.name?.trim())
      return undefined;
    const snapshot = JSON.stringify(sheet);
    if (snapshot === remoteSnapshot.current) return undefined;
    try {
      localStorage.setItem(`espiral:pending:${id}`, "1");
    } catch {
      /* A diferença do snapshot mantém a sincronização ativa sem cache. */
    }
    const timer = window.setTimeout(() => {
      salvarFichaEspiral(id, sheet)
        .then((saved) => {
          if (saved) {
            remoteSnapshot.current = snapshot;
            if (JSON.stringify(sheetSnapshotRef.current) === snapshot)
              localStorage.removeItem(`espiral:pending:${id}`);
            setSaveState("Salvo e compartilhado com o mestre");
          }
        })
        .catch(() =>
          setSaveState("Salvo neste dispositivo · sincronização pendente"),
        );
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [sheet, id, remoteReady, adaptacaoPendente]);
  useEffect(() => {
    if (!remoteReady || loadFailed || adaptacaoPendente) return undefined;
    let active = true,
      busy = false;
    const sync = async () => {
      if (busy || document.hidden) return;
      busy = true;
      const current = sheetSnapshotRef.current;
      const snapshot = JSON.stringify(current);
      try {
        if (
          (snapshot !== remoteSnapshot.current ||
            localStorage.getItem(`espiral:pending:${id}`)) &&
          current.name?.trim()
        ) {
          const saved = await salvarFichaEspiral(id, current);
          if (
            active &&
            saved &&
            JSON.stringify(sheetSnapshotRef.current) === snapshot
          ) {
            remoteSnapshot.current = snapshot;
            localStorage.removeItem(`espiral:pending:${id}`);
            setSaveState("Salvo e compartilhado com o mestre");
          }
        } else {
          const remote = await buscarFichaEspiral(id);
          if (
            active &&
            remote &&
            JSON.stringify(sheetSnapshotRef.current) === snapshot &&
            !localStorage.getItem(`espiral:pending:${id}`)
          ) {
            remoteSnapshot.current = JSON.stringify(remote);
            if (remoteSnapshot.current !== snapshot) setSheet(remote);
          }
        }
      } catch {
        /* Mantém a cópia local e tenta no próximo ciclo ou ao reconectar. */
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
    };
  }, [id, remoteReady, adaptacaoPendente, loadFailed]);
  useEffect(() => {
    const receive = (event) => {
      try {
        const next =
          event.type === "storage"
            ? event.key === storageKey
              ? JSON.parse(event.newValue || "null")
              : null
            : event.detail?.id === id
              ? event.detail.sheet
              : null;
        if (!next?.attributes || next.version !== 1) return;
        setSheet((previous) =>
          JSON.stringify(previous) === JSON.stringify(next)
            ? previous
            : normalizarFichaEspiral(next),
        );
      } catch {
        /* Ignora apenas registros inválidos. */
      }
    };
    window.addEventListener("espiral:sheet-updated", receive);
    window.addEventListener("storage", receive);
    return () => {
      window.removeEventListener("espiral:sheet-updated", receive);
      window.removeEventListener("storage", receive);
    };
  }, [id, storageKey]);
  useEffect(() => {
    const updateAnimation = (event) => {
      if (event.type === "storage" && event.key !== storageKey) return;
      if (event.type !== "storage" && event.detail?.fichaId !== `espiral:${id}`)
        return;
      try {
        const latest =
          event.type === "storage"
            ? JSON.parse(event.newValue || "null")
            : event.detail?.patch;
        if (latest)
          setSheet((previous) => {
            const temaFicha = latest.temaFicha ?? previous.temaFicha;
            const profileTokenAnimation =
                latest.profileTokenAnimation ?? previous.profileTokenAnimation,
              tabletopTokenAnimation =
                latest.tabletopTokenAnimation ??
                previous.tabletopTokenAnimation;
            if (
              JSON.stringify([
                profileTokenAnimation,
                tabletopTokenAnimation,
                temaFicha,
              ]) ===
              JSON.stringify([
                previous.profileTokenAnimation,
                previous.tabletopTokenAnimation,
                previous.temaFicha,
              ])
            )
              return previous;
            return {
              ...previous,
              profileTokenAnimation,
              tabletopTokenAnimation,
              temaFicha,
            };
          });
      } catch {}
    };
    window.addEventListener("darkness:espiral-theme-updated", updateAnimation);
    window.addEventListener("storage", updateAnimation);
    window.addEventListener(
      "darkness:token-animation-updated",
      updateAnimation,
    );
    return () => {
      window.removeEventListener(
        "darkness:espiral-theme-updated",
        updateAnimation,
      );
      window.removeEventListener("storage", updateAnimation);
      window.removeEventListener(
        "darkness:token-animation-updated",
        updateAnimation,
      );
    };
  }, [storageKey, id]);
  useEffect(() => {
    if (!embedded) document.title = sheet.name || "Ficha de personagem";
  }, [sheet.name, embedded]);
  const updateEquipment = (key, id, field, value) =>
    update(
      key,
      (Array.isArray(sheet[key]) ? sheet[key] : []).map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  const removeEquipment = (key, id) =>
    update(
      key,
      (Array.isArray(sheet[key]) ? sheet[key] : []).filter(
        (item) => item.id !== id,
      ),
    );
  async function addTemporaryResourceGrade(resourceName) {
    const answer = await solicitarDialogo(
      `Por quantas rolagens de teste o grau temporário de ${resourceName} ficará ativo?`,
      {
        titulo: `Grau temporário · ${resourceName}`,
        placeholder: "Ex.: 3",
        confirmarTexto: "Aplicar grau",
      },
    );
    if (answer === null) return;
    const rollsRemaining = Number(answer);
    if (
      !Number.isInteger(rollsRemaining) ||
      rollsRemaining < 1 ||
      rollsRemaining > 99
    ) {
      setNotice("Informe um número inteiro entre 1 e 99 rolagens.");
      return;
    }
    setSheet((previous) => ({
      ...previous,
      temporaryResources: {
        ...(previous.temporaryResources || {}),
        [resourceName]: [
          ...temporaryBonusesFor(resourceName, previous),
          { id: uniqueId(), rollsRemaining },
        ],
      },
    }));
    setNotice(
      `+1 grau temporário em ${resourceName} por ${rollsRemaining} rolagem(ns).`,
    );
  }
  async function importProfileImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Selecione um arquivo de imagem para o retrato.");
      return;
    }
    try {
      setNotice("Preparando foto de perfil…");
      const photo = await compressProfileImage(file, { fullHeight: protocol });
      if (!photo) {
        setNotice("");
        return;
      }
      update("profileImage", photo);
      setNotice("Foto de perfil atualizada.");
    } catch (error) {
      setNotice(error?.message || "Não foi possível preparar esta imagem.");
    }
  }
  const availableCampaigns = darknessSelected ? tabletopCampaigns : tabletopCampaigns.filter(item => item.tabletop_tipo === '3d');
  async function openTabletop() {
    setTabletopOpen(true);
    setTabletopError("");
    if (!hasEspiralToken(sheet)) {
      setTabletopError(MISSING_ESPIRAL_TOKEN);
      return;
    }
    setTabletopLoading(true);
    try {
      const campaigns = await sheetTabletopCampaigns(id, fichaDarkness, darknessTabletopEnabled);
      setTabletopCampaigns(campaigns);
    } catch (error) {
      setTabletopError(
        error.message || "Não foi possível carregar suas campanhas.",
      );
    } finally {
      setTabletopLoading(false);
    }
  }
  function enterTabletop(campaign) {
    if (!hasEspiralToken(sheet)) {
      setTabletopError(MISSING_ESPIRAL_TOKEN);
      return;
    }
    try {
      try {
        localStorage.setItem(storageKey, JSON.stringify(sheet));
      } catch {
        /* A ficha pode ser carregada do servidor sem cache local. */
      }
      const target = new URL(espiralTabletopUrl(id, campaign), window.location.origin);
      window.history.pushState({}, "", playerTabletopUrl(target.searchParams, darknessSelected));
      window.dispatchEvent(new PopStateEvent("popstate"));
      setTabletopOpen(false);
    } catch {
      setTabletopError(
        "Não foi possível salvar a imagem do personagem. Libere espaço neste dispositivo e tente novamente.",
      );
    }
  }
  async function importTabletopToken(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || tokenUploading) return;
    setTokenUploading(true);
    try {
      setTokenUploadStatus("Preparando imagem do personagem…");
      const prepared = await prepareTokenImage(file);
      if (!prepared)
        throw new Error(
          "Não foi possível preparar a imagem. Escolha outro arquivo.",
        );
      setSheet((previous) => ({ ...previous, tabletopTokenImage: prepared }));
      let locallySaved = false;
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            ...sheetSnapshotRef.current,
            tabletopTokenImage: prepared,
          }),
        );
        locallySaved = true;
      } catch {
        /* O envio remoto continua mesmo quando o cache está cheio. */
      }
      setTokenUploadStatus("Imagem preparada. Enviando para salvar…");
      try {
        const image = await externalizarImagens(prepared);
        if (!image) throw new Error("O envio não retornou uma imagem.");
        setSheet((previous) =>
          previous.tabletopTokenImage === prepared
            ? { ...previous, tabletopTokenImage: image }
            : previous,
        );
        try {
          localStorage.setItem(
            storageKey,
            JSON.stringify({
              ...sheetSnapshotRef.current,
              tabletopTokenImage: image,
            }),
          );
          locallySaved = true;
        } catch {}
        setTokenUploadStatus(
          locallySaved
            ? "Imagem do personagem atualizada."
            : "Imagem atualizada. Armazenamento local cheio; o salvamento da ficha continuará no servidor.",
        );
      } catch {
        setTokenUploadStatus(
          locallySaved
            ? "Imagem salva neste dispositivo. O envio ao armazenamento remoto não foi concluído."
            : "Imagem carregada, mas o armazenamento local está cheio e o envio da imagem falhou. Mantenha a ficha aberta e tente novamente para garantir o salvamento.",
        );
      }
    } catch (error) {
      setTokenUploadStatus(
        error?.message || "Não foi possível preparar a imagem.",
      );
    } finally {
      setTokenUploading(false);
    }
  }
  function withPavor(result) {
    if (!protocol || !sheet.pavor?.active) return result;
    const sides = [4, 6, 8, 10, 12].includes(sheet.pavor.sides)
      ? sheet.pavor.sides
      : 6;
    const resolved = applyPavor(result, randomDie(sides), sides);
    if (resolved.pavor.ends)
      setSheet((previous) => ({
        ...previous,
        pavor: { ...previous.pavor, active: false, sides: 6 },
      }));
    return {
      ...resolved,
      pavor: { ...resolved.pavor, colors: { ...sheet.pavor?.colors } },
    };
  }
  function roll(resourceOverride = resource, attributeOverride = attribute) {
    if (protocol) {
      if (!rolling)
        prepareRoll({
          label: resourceOverride,
          attribute: attributeOverride,
        });
      return;
    }
    if (rolling) return;
    setResource(resourceOverride);
    setAttribute(attributeOverride);
    const sides = (Number(sheet.attributes?.[attributeOverride]) || 2) * 2 + 2;
    setTemporaryAttributeDice((previous) => ({
      ...previous,
      [attributeOverride]: 0,
    }));
    const temporaryGrade = temporaryGradeFor(resourceOverride);
    const occupationDice = protocol
      ? occupationTraining(sheet, resourceOverride) +
        (occupationBonusActive && sheet.occupationBenefit?.type === "bonus"
          ? 1
          : 0)
      : 0;
    const requestedCount = Math.max(
      1,
      1 +
        (Number(sheet.resources?.[resourceOverride]) || 0) +
        temporaryGrade +
        occupationDice +
        (protocol ? pressureModifier(sheet, resourceOverride) : 0) +
        (Number(modifier) || 0) +
        (Number(temporaryAttributeDice[attributeOverride]) || 0),
    );
    const requestedPressure =
      sheet.pressure +
      (!protocol && resourceOverride === "Controle Mental" && sheet.sanity === 0
        ? 1
        : 0);
    const relationBonus =
      protocol && useRelationshipBonus ? sheet.relationshipBonus : null;
    const requestedExtras =
      Math.min(3, extraDiceCount) + (relationBonus ? 1 : 0);
    const pool = protocol
      ? protocolPool({
          count: requestedCount,
          pressure: requestedPressure,
          extra: requestedExtras,
        })
      : {
          count: requestedCount,
          pressure: requestedPressure,
          extra: extraDiceCount,
        };
    const count = pool.count,
      pressureCount = pool.pressure;
    const unmodifiedCount = Math.max(
      1,
      1 +
        (Number(sheet.resources?.[resourceOverride]) || 0) +
        temporaryGrade +
        occupationDice +
        (Number(temporaryAttributeDice[attributeOverride]) || 0),
    );
    const unmodifiedPool = protocol
      ? protocolPool({
          count: unmodifiedCount,
          pressure: requestedPressure,
          extra: requestedExtras,
        })
      : null;
    const extraDieSides = Array.from({ length: pool.extra }, (_, index) =>
      relationBonus && index === pool.extra - 1
        ? relationBonus.sides
        : extraDiceSides,
    );
    const extra = extraDieSides.map(randomDie);
    const baseResult = resolveRoll(
      Array.from({ length: count }, () => randomDie(sides)),
      Array.from({ length: pressureCount }, () => randomDie(6)),
      sides,
      difficulty,
    );
    const best = Math.max(baseResult.best, ...extra);
    const margin = best - difficulty;
    let result = protocol
      ? resolveProtocolRoll(
          baseResult.dice,
          baseResult.pressure,
          sides,
          difficulty,
          extra,
          extraDiceSides,
          extraDieSides,
        )
      : {
          ...baseResult,
          extra,
          extraSides: extraDiceSides,
          best,
          margin,
          outcome:
            margin <= -3
              ? "Falha grave"
              : margin < 0
                ? "Falha"
                : margin === 0
                  ? "Sucesso com consequência"
                  : margin < 3
                    ? "Sucesso"
                    : "Sucesso excepcional",
        };
    result = withPavor(result);
    if (protocol)
      result = {
        ...result,
        pressureEffect: settlePressure(sheet, result).report,
        bonusDice: Math.max(0, count - unmodifiedPool.count),
        penaltyDice: Math.max(0, unmodifiedPool.count - count),
      };
    if (relationBonus) {
      result = {
        ...result,
        relationshipBonus: relationBonus,
        relationshipExtraIndex: extra.length - 1,
      };
      update("relationshipBonus", null);
      setUseRelationshipBonus(true);
    }
    const survival =
      resourceOverride === "Propósito" &&
      attributeOverride === "pulso" &&
      Number(sheet.integrity) === 0;
    if (survival) {
      setSheet((previous) => ({
        ...previous,
        failures: Math.max(
          0,
          Math.min(
            3,
            (Number(previous.failures) || 0) + (result.margin < 0 ? 1 : -1),
          ),
        ),
      }));
    }
    setRolling(true);
    setHistory((previous) =>
      [
        {
          ...result,
          survival,
          difficulty,
          context: rollContext?.label,
          category: rollContext?.category,
          label: `${ATTRIBUTES[attributeOverride].name} + ${resourceOverride}`,
          attribute: attributeOverride,
          sides,
          type: "test",
          at: Date.now(),
        },
        ...previous,
      ].slice(0, 12),
    );
    showRollResult();
    if (temporaryGrade) {
      setSheet((previous) => {
        const nextBonuses = temporaryBonusesFor(resourceOverride, previous)
          .map((bonus) => ({
            ...bonus,
            rollsRemaining: bonus.rollsRemaining - 1,
          }))
          .filter((bonus) => bonus.rollsRemaining > 0);
        const temporaryResources = { ...(previous.temporaryResources || {}) };
        if (nextBonuses.length)
          temporaryResources[resourceOverride] = nextBonuses;
        else delete temporaryResources[resourceOverride];
        return { ...previous, temporaryResources };
      });
    }
    if (protocol)
      setSheet((previous) => settlePressure(previous, result).sheet);
    else update("pressure", 0);
    window.setTimeout(() => setRolling(false), protocol ? 1250 : 650);
  }
  function rollDefense(dodge) {
    if (rolling) return;
    const dice = {
      capacity: { sides: defenseDieSides, value: randomDie(defenseDieSides) },
    };
    if (dodge)
      dice.impulse = {
        sides: defenseDieSides,
        value: randomDie(defenseDieSides),
      };
    const result = rollOppositionSide(dice);
    setHistory((previous) =>
      [
        {
          ...result,
          label: dodge ? "Esquiva" : "Defesa Natural",
          attribute: "sentido",
          defense: dodge ? "dodge" : "natural",
          at: Date.now(),
        },
        ...previous,
      ].slice(0, 12),
    );
    setRolling(true);
    showRollResult();
    window.setTimeout(() => setRolling(false), 1250);
  }

  function rollAttribute(key) {
    if (protocol) {
      if (!rolling)
        prepareRoll({ label: ATTRIBUTES[key].name, attribute: key });
      return;
    }
    if (rolling) return;
    const stage = sheet.attributes[key];
    const sides = stage * 2 + 2;
    const relationBonus =
      protocol && useRelationshipBonus ? sheet.relationshipBonus : null;
    const attributePool = protocol
      ? protocolPool({
          count: Math.max(
            1,
            1 +
              (temporaryAttributeDice[key] || 0) +
              pressureModifier(sheet, ""),
          ),
          pressure: Number(sheet.pressure) || 0,
          extra: relationBonus ? 1 : 0,
        })
      : null;
    const dice = Array.from(
      {
        length: protocol
          ? attributePool.count
          : 1 + (temporaryAttributeDice[key] || 0),
      },
      () => randomDie(sides),
    );
    const attributePressure = protocol
      ? Array.from({ length: attributePool.pressure }, () => randomDie(6))
      : [];
    setAttribute(key);
    setTemporaryAttributeDice((previous) => ({ ...previous, [key]: 0 }));
    setRolling(true);
    let attributeResult = protocol
      ? {
          ...withPavor(
            resolveProtocolRoll(
              dice,
              attributePressure,
              sides,
              difficulty,
              relationBonus ? [randomDie(relationBonus.sides)] : [],
              relationBonus?.sides || 6,
            ),
          ),
          type: "test",
          ...(relationBonus
            ? { relationshipBonus: relationBonus, relationshipExtraIndex: 0 }
            : {}),
        }
      : {
          type: "formula",
          dice,
          sides,
          pressure: [],
          modifier: 0,
          total: Math.max(...dice),
        };
    if (protocol) {
      attributeResult = {
        ...attributeResult,
        pressureEffect: settlePressure(sheet, attributeResult).report,
      };
      setSheet((previous) => settlePressure(previous, attributeResult).sheet);
    }
    if (relationBonus) {
      update("relationshipBonus", null);
      setUseRelationshipBonus(true);
    }
    setHistory((previous) =>
      [
        {
          ...attributeResult,
          attributeOnly: true,
          label: ATTRIBUTES[key].name + " · somente atributo",
          sides,
          at: Date.now(),
        },
        ...previous,
      ].slice(0, 12),
    );
    showRollResult();
    window.setTimeout(() => setRolling(false), protocol ? 1250 : 650);
  }
  function rollInjuryDie() {
    const survivalResult = history[0];
    if (rolling || !survivalResult?.survival || !(survivalResult.margin < 0))
      return;
    const value = randomDie(20);
    setRolling(true);
    setHistory((previous) =>
      [
        {
          type: "formula",
          tipo: "lesao",
          injuryDie: true,
          label: "Dado de Lesão · 1d20",
          dice: [value],
          sides: 20,
          pressure: [],
          total: value,
          modifier: 0,
          survivalRollAt: survivalResult.at,
          at: Date.now(),
        },
        ...previous,
      ].slice(0, 12),
    );
    showRollResult();
    window.setTimeout(() => setRolling(false), protocol ? 1250 : 650);
  }
  function rollFormula() {
    if (rolling) return;
    const parsed = parseDiceFormula(customFormula);
    if (!parsed || (protocol && parsed.amount > 6)) {
      setFormulaError(
        protocol
          ? "Use até 6 dados na rolagem livre (ex.: 2d6+3)."
          : "Use 1d4 a 50d100, com modificador opcional (ex.: 2⬡6+3).",
      );
      return;
    }
    setFormulaError("");
    const dice = Array.from({ length: parsed.amount }, () =>
      randomDie(parsed.sides),
    );
    setRolling(true);
    setHistory((previous) =>
      [
        {
          type: "formula",
          label: parsed.formula,
          dice,
          sides: parsed.sides,
          pressure: [],
          total: dice.reduce((sum, die) => sum + die, parsed.modifier),
          modifier: parsed.modifier,
          at: Date.now(),
        },
        ...previous,
      ].slice(0, 12),
    );
    window.setTimeout(() => setRolling(false), protocol ? 1250 : 650);
  }
  function rollWeaponDamage(weapon) {
    if (rolling) return;
    const parsed = parseDiceFormula(weapon.damage);
    if (!parsed) {
      setNotice(
        `Dano inválido para ${weapon.name || "a arma"}. Use uma fórmula como 1◇8 ou 2⬡6+2.`,
      );
      return;
    }
    setNotice("");
    const dice = Array.from({ length: parsed.amount }, () =>
      randomDie(parsed.sides),
    );
    setRolling(true);
    setHistory((previous) =>
      [
        {
          type: "formula",
          tipo: "dano",
          label: `${weapon.name || "Dano"} · ${parsed.formula}`,
          dice,
          sides: parsed.sides,
          pressure: [],
          total: dice.reduce((sum, die) => sum + die, parsed.modifier),
          modifier: parsed.modifier,
          at: Date.now(),
        },
        ...previous,
      ].slice(0, 12),
    );
    showRollResult();
    window.setTimeout(() => setRolling(false), protocol ? 1250 : 650);
  }
  function exportSheet() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(sheet, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `espiral-${id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }
  async function importSheet(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (
        data.version !== 1 ||
        !Object.keys(ATTRIBUTES).every(
          (k) =>
            Number.isInteger(data.attributes?.[k]) &&
            data.attributes[k] >= 1 &&
            data.attributes[k] <= 5,
        ) ||
        !RESOURCES.every(
          (k) =>
            Number.isInteger(data.resources?.[k]) &&
            data.resources[k] >= 0 &&
            data.resources[k] <= 4,
        ) ||
        (data.temporaryResources !== undefined &&
          (typeof data.temporaryResources !== "object" ||
            data.temporaryResources === null ||
            !Object.entries(data.temporaryResources).every(
              ([resourceName, bonuses]) =>
                RESOURCES.includes(resourceName) &&
                Array.isArray(bonuses) &&
                bonuses.every(
                  (bonus) =>
                    Number.isInteger(bonus?.rollsRemaining) &&
                    bonus.rollsRemaining > 0 &&
                    bonus.rollsRemaining <= 99,
                ),
            ))) ||
        !Object.keys(VERTENTES).includes(data.vertente) ||
        !["later", "creation"].includes(data.integrityTable) ||
        ![
          "name",
          "occupation",
          "player",
          "age",
          "purpose",
          "notes",
          "inventory",
          "abilities",
        ].every((k) => typeof data[k] === "string") ||
        (data.profileImage !== undefined &&
          typeof data.profileImage !== "string") ||
        (data.tabletopTokenImage !== undefined &&
          typeof data.tabletopTokenImage !== "string") ||
        !["integrity", "sanity", "hope", "pressure", "failures"].every(
          (k) => Number.isInteger(data[k]) && data[k] >= 0,
        ) ||
        data.integrity >
          integrityMax(data.attributes.pulso, data.integrityTable) ||
        data.sanity > 10 ||
        data.hope > 10 ||
        data.pressure > 20 ||
        data.failures > 3 ||
        !Array.isArray(data.injuries) ||
        !data.injuries.every(
          (i) =>
            typeof i.id === "string" &&
            typeof i.region === "string" &&
            typeof i.severity === "string" &&
            typeof i.note === "string",
        )
      )
        throw new Error();
      setSheet(normalizarFichaEspiral({ ...freshSheet(), ...data }));
      setHistory([]);
      setNotice("Ficha importada e salva neste dispositivo.");
    } catch {
      setNotice(
        "Arquivo inválido. Selecione uma ficha JSON exportada pelo ESPIRAL.",
      );
    }
    event.target.value = "";
  }

  // Unifica itens estruturados e entradas antigas no inventário exibido.
  const structuredInventory = Array.isArray(sheet.inventoryItems)
    ? sheet.inventoryItems
    : [];
  const structuredNames = new Set(
    structuredInventory.map((item) =>
      String(item.name || "")
        .trim()
        .toLocaleLowerCase("pt-BR"),
    ),
  );
  const inventarioVisual = [
    ...weapons.map((item, index) => {
      const catalogItem = catalogInventoryItem(item.name);
      const weaponGroup = item.weaponGroup || catalogItem.weaponGroup;
      return {
        key: `weapon-${item.id || index}`,
        name: item.name || "Arma sem nome",
        kind: "Arma",
        category: item.category || catalogItem.category || "armas",
        summary: item.damage ? `Dano ${item.damage}` : "Arma",
        description:
          item.detail ||
          catalogItem.detail ||
          "Arma registrada no equipamento do personagem.",
        properties: [
          {
            label: "Dano",
            value: item.damage || catalogItem.damage || "Não informado",
          },
          ...(contarBalas
            ? [{ label: "Munição", value: item.ammo ?? "Não registrada" }]
            : []),
          {
            label: "Grupo",
            value:
              weaponGroup === "fogo"
                ? "Arma de fogo"
                : weaponGroup === "brancas"
                  ? "Arma branca"
                  : "Não informado",
          },
        ],
      };
    }),
    ...protections.map((item, index) => {
      const catalogItem = catalogInventoryItem(item.name);
      return {
        key: `protection-${item.id || index}`,
        name: item.name || "Proteção sem nome",
        kind: "Proteção",
        category: item.category || catalogItem.category || "protecoes",
        summary: item.value ? `Proteção ${item.value}` : "Proteção",
        description:
          item.detail ||
          catalogItem.detail ||
          "Proteção registrada no equipamento do personagem.",
        properties: [
          {
            label: "Proteção",
            value: item.value || catalogItem.value || "Não informada",
          },
          {
            label: "Região",
            value: item.region || catalogItem.region || "Não informada",
          },
        ],
      };
    }),
    ...structuredInventory.map((item, index) => {
      const catalogItem = catalogInventoryItem(item.name);
      const category = item.category || catalogItem.category;
      return {
        key: `item-${item.id || index}`,
        name: item.name || "Item sem nome",
        kind: "Equipamento",
        category,
        summary: inventoryCategoryName(category),
        description:
          item.detail ||
          catalogItem.detail ||
          "Equipamento registrado no inventário do personagem.",
        quantity: Number(item.quantity) || 1,
        properties: [
          { label: "Categoria", value: inventoryCategoryName(category) },
          { label: "Quantidade", value: Number(item.quantity) || 1 },
        ],
      };
    }),
    ...String(sheet.inventory || "")
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean)
      .filter((name) => !structuredNames.has(name.toLocaleLowerCase("pt-BR")))
      .map((name, index) => {
        const catalogItem = catalogInventoryItem(name);
        return {
          key: `legacy-${index}-${name}`,
          name,
          kind: "Equipamento",
          category: catalogItem.category || "",
          summary: inventoryCategoryName(catalogItem.category),
          description:
            catalogItem.detail ||
            "Item pessoal registrado no inventário do personagem.",
          properties: catalogItem.category
            ? [
                {
                  label: "Categoria",
                  value: inventoryCategoryName(catalogItem.category),
                },
              ]
            : [{ label: "Tipo", value: "Item pessoal" }],
        };
      }),
  ];
  const selectedInventoryItem =
    inventarioVisual.find((item) => item.key === selectedInventoryKey) ||
    inventarioVisual[0] ||
    null;
  const inventorySlotCount = Math.max(
    20,
    Math.ceil(inventarioVisual.length / 5) * 5,
  );

  const Portrait = dossier ? "div" : "button";
  const selectedGear = [
    weapons.find((item) => item.id === selectedWeapon),
    protections.find((item) => item.id === selectedProtection),
  ].filter(Boolean);
  const toggleIdentity = () => {
    setEditing(!editing);
    if (protocol && !editing) setMobilePanel("content");
  };
  const combatKit = (
    <section className="es-combat-kit" aria-label="Armas e proteções">
      <div className="es-equipment-column">
        <header>
          <div>
            <span className="es-eyebrow">
              ARMAS <span className="es-kit-count">{weapons.length}</span>
            </span>
            <small>Seu arsenal · dano por ataque</small>
          </div>
          <button
            type="button"
            onClick={() => {
              const item = { id: uniqueId(), name: "", damage: "" };
              update("weapons", [...weapons, item]);
              setSelectedWeapon(item.id);
              if (protocol) setWeaponPage(Math.floor(weapons.length / 2));
            }}
          >
            + Arma
          </button>
        </header>
        <div className="es-kit-icons" aria-label="Armas equipadas">
          {visibleWeapons.map((weapon, index) => (
            <button
              type="button"
              key={weapon.id}
              aria-label={`Ver arma ${weapon.name || "sem nome"} ${index + 1}`}
              title={weapon.name || "Arma sem nome"}
              aria-pressed={selectedWeapon === weapon.id}
              onClick={() =>
                setSelectedWeapon(
                  selectedWeapon === weapon.id ? null : weapon.id,
                )
              }
            >
              <InventoryIcon item={{ ...weapon, category: "armas-fogo" }} />
              {protocol && (
                <span className="pd-equipment-icon-name">
                  {weapon.name || "Arma sem nome"}
                </span>
              )}
            </button>
          ))}
        </div>
        {protocol && weapons.length > 2 && (
          <nav className="pd-weapon-pages" aria-label="Páginas de armas">
            <button
              type="button"
              aria-label="Armas anteriores"
              disabled={currentWeaponPage === 0}
              onClick={() => {
                setWeaponPage(currentWeaponPage - 1);
                setSelectedWeapon(null);
              }}
            >
              ←
            </button>
            <span>
              {currentWeaponPage * 2 + 1}–
              {Math.min(weapons.length, currentWeaponPage * 2 + 2)} de{" "}
              {weapons.length}
            </span>
            <button
              type="button"
              aria-label="Próximas armas"
              disabled={currentWeaponPage === weaponPages - 1}
              onClick={() => {
                setWeaponPage(currentWeaponPage + 1);
                setSelectedWeapon(null);
              }}
            >
              →
            </button>
          </nav>
        )}
        {weapons.length === 0 ? (
          <p className="es-equipment-empty">Nenhuma arma equipada.</p>
        ) : (
          visibleWeapons.map((weapon) => (
            <div
              className={`es-kit-reveal ${selectedWeapon === weapon.id ? "is-open" : ""}`}
              key={weapon.id}
              aria-hidden={selectedWeapon !== weapon.id}
              inert={selectedWeapon !== weapon.id}
            >
              <div className="es-kit-reveal-clip">
                <div className="es-equipment-row">
                  {protocol && (
                    <span className="pd-equipment-edit-title">Editar arma</span>
                  )}
                  {(() => {
                    const iconName =
                      { Carabina: "Fuzil", Rifle: "Fuzil" }[weapon.name] ||
                      weapon.name;
                    const icon = obterIconeItem({
                      nome: iconName,
                      categoria: "armas-fogo",
                    });
                    const isImage =
                      typeof icon === "string" &&
                      (icon.includes(".svg") || icon.startsWith("data:image"));
                    return (
                      <span
                        className="es-weapon-icon"
                        title={weapon.name || "Arma"}
                      >
                        {isImage ? (
                          <img src={icon} alt="" />
                        ) : (
                          <Icon path={icon} size={0.85} />
                        )}
                      </span>
                    );
                  })()}
                  <input
                    aria-label="Nome da arma"
                    value={weapon.name}
                    onChange={(event) =>
                      updateEquipment(
                        "weapons",
                        weapon.id,
                        "name",
                        event.target.value,
                      )
                    }
                    placeholder="Nome da arma"
                  />
                  {contarBalas && (
                    <WeaponAmmoEditor
                      name={weapon.name || "arma"}
                      value={weapon.ammo}
                      onChange={(value) =>
                        updateEquipment("weapons", weapon.id, "ammo", value)
                      }
                    />
                  )}
                  <label className="es-kit-damage">
                    <span>DANO</span>
                    <EspiralDiceInput
                      aria-label="Dano da arma"
                      value={weapon.damage}
                      onChange={(event) =>
                        updateEquipment(
                          "weapons",
                          weapon.id,
                          "damage",
                          event.target.value,
                        )
                      }
                      placeholder="Dano"
                    />
                  </label>
                  <button
                    type="button"
                    className="es-damage-roll"
                    aria-label={`Rolar dano de ${weapon.name || "arma"}`}
                    onClick={() => rollWeaponDamage(weapon)}
                    disabled={rolling}
                  >
                    Rolar dano
                  </button>
                  <button
                    type="button"
                    aria-label="Remover arma"
                    onClick={() => removeEquipment("weapons", weapon.id)}
                  >
                    {protocol ? "Remover arma" : "×"}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
  function renderInjuryContent() {
    if (protocol)
      return (
        <>
          <SectionTitle
            number="04"
            title="Corpo & marcas"
            aside="INTEGRIDADE E TRAUMAS"
          />
          <TraumaIntegrity
            sheet={sheet}
            setSheet={setSheet}
            maximum={maximum}
            region={region}
            setRegion={setRegion}
          />
        </>
      );

    return (
      <>
        <SectionTitle
          number="04"
          title="Ferimentos"
          aside="LESÕES & SOBREVIVÊNCIA"
        />
        <p className="es-description">
          Escolha a parte do corpo e informe o dano. A ficha calcula a lesão e
          desconta a Integridade.
        </p>
        <SheetSurvival sheetId={`espiral:${id}`} campaign={campaign} />
        <div className="es-injury-workspace">
          <BodyMap
            injuries={sheet.injuries}
            protections={protections}
            selectedRegion={region}
            onSelect={setRegion}
          />
          <div className="es-injury-form">
            <div
              className="pd-injury-modes"
              role="group"
              aria-label="Tipo de tratamento"
            >
              <button
                type="button"
                aria-pressed={injuryMode === "damage"}
                onClick={() => setInjuryMode("damage")}
              >
                Ferimento
              </button>
              <button
                type="button"
                aria-pressed={injuryMode === "healing"}
                onClick={() => setInjuryMode("healing")}
              >
                Cura
              </button>
            </div>
            {injuryMode === "healing" ? (
              <EspiralHealing
                sheet={sheet}
                setSheet={setSheet}
                region={region}
                onRegionChange={setRegion}
                regions={BODY_REGIONS}
                maximum={maximum}
              />
            ) : (
              <EspiralDamage
                region={region}
                integrity={Number(sheet.integrity)}
                regions={BODY_REGIONS}
                onRegionChange={setRegion}
                onApply={(injury) => {
                  if (!injury.impact) return;
                  setSheet((previous) => ({
                    ...previous,
                    integrity: Math.max(
                      0,
                      (Number(previous.integrity) || 0) - injury.impact,
                    ),
                    injuries: [
                      ...previous.injuries,
                      { ...injury, id: uniqueId() },
                    ],
                  }));
                }}
              />
            )}
            <details className="es-manual-injury">
              <summary>Registrar uma lesão sem descontar Integridade</summary>
              <div className="es-manual-injury-fields">
                <label className="es-field">
                  <span>Região</span>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                  >
                    {BODY_REGIONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label className="es-field">
                  <span>Gravidade</span>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                  >
                    {[
                      "Superficial",
                      "Moderada",
                      "Grave",
                      "Crítica",
                      "Catastrófica",
                      "Fatal",
                    ].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <Field
                  label="Descrição da lesão"
                  value={injuryNote}
                  onChange={setInjuryNote}
                  placeholder="O que deixou essa marca?"
                />
                <button
                  className="es-primary"
                  onClick={() => {
                    update("injuries", [
                      ...sheet.injuries,
                      {
                        id: uniqueId(),
                        region,
                        severity,
                        note: injuryNote,
                      },
                    ]);
                    setInjuryNote("");
                  }}
                >
                  Registrar lesão +
                </button>
              </div>
            </details>
          </div>
          <aside className="pd-injury-list" aria-label="Lesões registradas">
            <details className="pd-injury-reference">
              <summary>Consultar graus de lesão</summary>
              <p>
                Impacto: 1–3 superficial · 4–6 moderada · 7–9 grave · 10–12
                crítica · 13+ catastrófica em membros ou fatal em região
                crítica.
              </p>
            </details>
            <h3 className="pd-injury-list-title">
              Ferimentos registrados <small>{sheet.injuries.length}</small>
            </h3>
            {sheet.injuries.length === 0 ? (
              <div className="es-empty">Nenhum ferimento registrado.</div>
            ) : (
              sheet.injuries.map((injury) =>
                protocol ? (
                  <InjuryRecord
                    key={injury.id}
                    injury={injury}
                    onRemove={() =>
                      update(
                        "injuries",
                        sheet.injuries.filter((item) => item.id !== injury.id),
                      )
                    }
                  />
                ) : (
                  <div className="es-injury" key={injury.id}>
                    <div>
                      <span>
                        {injury.region} / {injury.severity}
                      </span>
                      <p>{injury.note || "Sem descrição."}</p>
                      {injury.impact != null && (
                        <p>
                          Impacto {injury.impact} · Dano {injury.damage} −
                          Proteção {injury.protection} − Outros efeitos{" "}
                          {injury.reduction}
                        </p>
                      )}
                      <p>{INJURY_EFFECTS[injury.severity]}</p>
                      {injury.bleeding && <strong>Sangramento</strong>}
                      <small>
                        Remover o registro não recupera Integridade.
                      </small>
                    </div>
                    <button
                      aria-label={`Remover lesão em ${injury.region}`}
                      onClick={() =>
                        update(
                          "injuries",
                          sheet.injuries.filter((i) => i.id !== injury.id),
                        )
                      }
                    >
                      Remover
                    </button>
                  </div>
                ),
              )
            )}
          </aside>
        </div>
      </>
    );
  }
  const defenseCard = (
    <section className="es-defense-card" aria-label="Defesa">
      {protocol ? (
        <div className="pd-defense-summary">
          <div className="pd-defense-values">
            <div>
              <span>ESQUIVA</span>
              <strong>{protocolDefense.dodge}</strong>
              <small>+1 êxito na base</small>
            </div>
            <div className="pd-defense-base">
              <span>DEFESA BASE</span>
              <strong>{protocolDefense.base}</strong>
              <small>êxito(s)</small>
            </div>
            <div>
              <span>BLOQUEIO</span>
              <strong>{protocolDefense.block}</strong>
              <small>Pulso</small>
            </div>
          </div>
          <p>
            Sentido <DieGlyph sides={sheet.attributes.sentido * 2 + 2} /> ·
            Pulso <DieGlyph sides={sheet.attributes.pulso * 2 + 2} />
          </p>
        </div>
      ) : (
        <>
          <span className="es-eyebrow">DEFESA</span>
          <strong>{defense}</strong>
          <div>
            <b>{ATTRIBUTES.sentido.stages[sheet.attributes.sentido - 1]}</b>
            <small>
              Sentido <DieGlyph sides={sheet.attributes.sentido * 2 + 2} /> ·
              Defesa base
            </small>
          </div>
        </>
      )}
    </section>
  );

  if (needsRemoteSheet && ((!remoteReady && isUnlinkedBlankSheet(sheet)) || loadFailed)) {
    return <main className="espiral-app">
      {loadFailed ? <div role="alert">
        <p>Não foi possível carregar a ficha Darkness.</p>
        <button type="button" onClick={() => setLoadAttempt(value => value + 1)}>Tentar novamente</button>
      </div> : <p role="status">Carregando ficha…</p>}
    </main>;
  }

  function renderAttributeRail(choice) {
    return (
      <div className="es-rail-attributes">
        {protocol && (
          <span className="pd-symbol-emergence" aria-hidden="true" />
        )}
        {protocol && (
          <AttributeSymbolLinks
            symbol={portraitTheme.symbol}
            active={attribute}
          />
        )}
        {Object.entries(ATTRIBUTES).map(([key, attr]) => {
          const stage = sheet.attributes[key];
          return (
            <div
              className={`es-rail-attribute ${(choice ? choice.selected : highlightedAttribute) === key ? "selected" : ""}`}
              key={key}
            >
              <span className="es-rail-name">{attr.name}</span>
              <div className="es-attribute-dice-controls">
                <button
                  type="button"
                  className="es-attribute-roll"
                  disabled={rolling || choice?.locked}
                  aria-pressed={choice ? choice.selected === key : undefined}
                  onClick={() => choice ? choice.onChange(key) : rollAttribute(key)}
                  aria-label={(choice ? "Selecionar " : "Rolar somente ") + attr.name}
                  title={choice ? "Selecionar " + attr.name :
                    protocol
                      ? "Preparar Oposição com " + attr.name
                      : "Rolar " +
                        (1 + (temporaryAttributeDice[key] || 0)) +
                        " dado(s) de " +
                        attr.name
                  }
                >
                  <EspiralDie sides={stage * 2 + 2} />
                </button>
                {!choice && <button
                  type="button"
                  className="es-attribute-add"
                  disabled={
                    rolling ||
                    (!protocol &&
                      (temporaryAttributeDice[key] || 0) >= 49)
                  }
                  onClick={() =>
                    protocol
                      ? prepareRoll({
                          label: ATTRIBUTES[key].name,
                          attribute: key,
                          impulse: true,
                        })
                      : setTemporaryAttributeDice((previous) => ({
                          ...previous,
                          [key]: (previous[key] || 0) + 1,
                        }))
                  }
                  aria-label={
                    protocol
                      ? "Preparar Impulso de " + attr.name
                      : "Adicionar dado temporário de " + attr.name
                  }
                  title={
                    protocol
                      ? "Preparar um Impulso para o teste"
                      : "Adicionar um dado à próxima rolagem"
                  }
                >
                  +
                </button>}
                {temporaryAttributeDice[key] > 0 && (
                  <button
                    type="button"
                    className="es-attribute-quantity"
                    onClick={() =>
                      setTemporaryAttributeDice((previous) => ({
                        ...previous,
                        [key]: 0,
                      }))
                    }
                    aria-label={"Restaurar um dado de " + attr.name}
                    title="Restaurar 1 dado"
                  >
                    ×{1 + temporaryAttributeDice[key]}
                  </button>
                )}
              </div>
              <small className="es-rail-stage">ESTÁGIO {stage}</small>
              <em className="es-rail-detail">
                {attr.stages[stage - 1]}
              </em>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`espiral-app ${protocol ? "protocolo-app" : ""} ${embedded ? "es-embedded" : ""}`}
      data-perception={protocol ? mindState.perception : undefined}
      data-mobile-panel={mobilePanel}
      data-pavor-active={
        protocol && Boolean(sheet.oppositionPressure?.intensity)
      }
      data-portrait-symbol={protocol ? portraitTheme.symbol : undefined}
      data-theme-pride={protocol && Boolean(portraitTheme.flag)}
      style={{
        ...pavorColorsStyle(sheet.oppositionPressure?.colors),
        ...prideThemeStyle(portraitTheme, sheet.customPrideFlag),
        "--pd-hope-saturation": mindState.saturation,
        "--pd-perception-loss": (10 - mindState.sanity) / 10,
        "--es-accent": sheet.temaFicha?.primaria,
        "--pd-accent": sheet.temaFicha?.primaria,
        "--es-surface": protocol
          ? sheetThemeSurface(
              sheet.temaFicha?.secundaria,
              portraitTheme,
              "secundaria",
            )
          : sheet.temaFicha?.secundaria,
        "--es-text": sheet.temaFicha?.texto,
        "--es-bg": protocol
          ? sheetThemeSurface(sheet.temaFicha?.fundo, portraitTheme, "fundo")
          : sheet.temaFicha?.fundo,
        "--es-line": sheet.temaFicha?.borda,
        "--es-muted": "color-mix(in srgb, var(--es-text) 65%, var(--es-bg))",
      }}
    >
      <header className="es-topbar" ref={headerRef}>
        <a
          href="/"
          className="es-brand"
          onClick={(event) => {
            if (embedded) event.preventDefault();
          }}
        >
          <Spiral small />
          <span>{protocol ? <ProtocolLogo /> : "ESPIRAL"}</span>
          <span className="es-brand-caption">
            {[sheet.pronoun || sheet.player, sheet.name, sheet.vertente]
              .filter(Boolean)
              .join(" · ") || "NOME DO PERSONAGEM"}
          </span>
        </a>
        {protocol && (
          <div className="pd-identity">
            <span className="pd-kicker">
              DOSSIÊ PESSOAL <i /> EM ATIVIDADE
            </span>
            <div className="pd-name-line">
              <h1>{sheet.name || "Novo investigador"}</h1>
              {dossier && (
                <button
                  type="button"
                  className="pd-edit-identity"
                  onClick={toggleIdentity}
                  aria-expanded={editing}
                  aria-label={editing ? "Fechar edição" : "Editar identidade"}
                  title={editing ? "Fechar edição" : "Editar identidade"}
                >
                  <Icon path={mdiPencilOutline} size={0.8} aria-hidden="true" />
                </button>
              )}
            </div>
            <p>{sheet.occupation || "Ocupação não informada"}</p>
            <div className="pd-identity-tags">
              <span>{sheet.vertente}</span>
              {sheet.pronoun && <span>{sheet.pronoun}</span>}
              {sheet.age && <span>{sheet.age} anos</span>}
            </div>
            <div className="pd-player">
              <small>INTERPRETADO POR</small>
              <strong>{sheet.player || "Jogador"}</strong>
            </div>
          </div>
        )}
        <span className="es-save" role="status">
          <i />
          {saveState}
        </span>
        <nav className="es-top-actions" aria-label="Ações da ficha">
          {!embedded && (
            <PlayerPageLink
              className="es-icon-button"
              id={id}
              sistema="espiral"
              aria-label="Página do Jogador"
              data-tooltip="Página do jogador"
            >
              <Icon
                path={mdiAccountCircleOutline}
                size={0.9}
                aria-hidden="true"
              />
            </PlayerPageLink>
          )}
          {!embedded && (
            <button
              type="button"
              className="es-icon-button"
              aria-label="Entrar no tabletop"
              data-tooltip="Tabletop"
              onClick={openTabletop}
            >
              <Icon
                path={mdiDiceMultipleOutline}
                size={0.9}
                aria-hidden="true"
              />
            </button>
          )}
          <a
            className="es-icon-button"
            aria-label="Loja da Helena"
            data-tooltip="Loja"
            href={`?sistema=espiral&lojaEspiral=1&ficha=${encodeURIComponent(id)}`}
          >
            <Icon path={mdiStoreOutline} size={0.9} aria-hidden="true" />
          </a>
          <a
            className="es-icon-button"
            aria-label="Transformação"
            data-tooltip="Evolução"
            href={`?sistema=espiral&transformacao=1&ficha=${encodeURIComponent(id)}`}
          >
            <Icon path={mdiAutoFix} size={0.9} aria-hidden="true" />
          </a>
          <button
            className="es-icon-button"
            onClick={exportSheet}
            data-tooltip="Exportar ficha"
            aria-label="Exportar ficha JSON"
          >
            <Icon path={mdiDownload} size={0.9} aria-hidden="true" />
          </button>
        </nav>
      </header>
      {tabletopAccessError && !hasEspiralToken(sheet) && (
        <p role="alert">{MISSING_ESPIRAL_TOKEN}</p>
      )}
      {darknessAdaptation && (
        <AdaptacaoDarkness
          original={sheet}
          sistema="espiral"
          fichaId={id}
          onClose={() => setDarknessAdaptation(false)}
          onComplete={(newId) => {
            window.location.href = `/?sistema=darkness&protocolo=1&ficha=${encodeURIComponent(newId)}`;
          }}
        />
      )}
      {adaptacaoPendente && (
        <AdaptacaoEspiral
          verificarExistente={false}
          personagem={adaptacaoPendente}
          fichaId={id}
          onClose={() => {
            setAdaptacaoPendente(null);
            legacyImportsInProgress.delete(id);
          }}
          onConcluir={(adaptada) => {
            setSheet(normalizarFichaEspiral(adaptada));
            setAdaptacaoPendente(null);
            setNotice("Adaptação concluída com suas escolhas.");
          }}
        />
      )}
      {protocol && !embedded && (
        <div
          className="pd-mobile-navigation"
          onKeyDown={(event) => {
            if (event.key === "Escape") setMobileMenuOpen(false);
          }}
        >
          <button
            type="button"
            className="pd-mobile-menu-trigger"
            aria-expanded={mobileMenuOpen}
            aria-controls="pd-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{mobileMenuOpen ? "×" : "☰"}</span>
            <span>
              {mobilePanel === "attributes"
                ? "Atributos & estado"
                : tab === "Visão geral"
                  ? "Recursos"
                  : tab}
            </span>
            <small>{mobileMenuOpen ? "Fechar" : "Menu"}</small>
          </button>
          {mobileMenuOpen && (
            <nav
              id="pd-mobile-menu"
              className="pd-mobile-menu"
              aria-label="Navegação mobile"
            >
              <small>SEÇÕES DA FICHA</small>
              <div>
                {[
                  "Atributos & estado",
                  "Recursos",
                  "Corpo & marcas",
                  "Habilidades",
                  "Inventário",
                  "Anotações",
                  "Relacionamentos",
                  "Background",
                  "Personalização",
                ].map((name) => (
                  <button
                    type="button"
                    key={name}
                    aria-current={
                      (name === "Atributos & estado" &&
                        mobilePanel === "attributes") ||
                      (mobilePanel === "content" &&
                        (name === "Recursos"
                          ? tab === "Visão geral"
                          : tab === name))
                        ? "page"
                        : undefined
                    }
                    onClick={() => {
                      setMobilePanel(
                        name === "Atributos & estado"
                          ? "attributes"
                          : "content",
                      );
                      setTab(
                        name === "Recursos" || name === "Atributos & estado"
                          ? "Visão geral"
                          : name,
                      );
                      setMobileMenuOpen(false);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <small>ATALHOS</small>
              <div>
                <PlayerPageLink id={id} sistema="espiral">
                  Página do jogador
                </PlayerPageLink>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openTabletop();
                  }}
                >
                  Tabletop
                </button>
                <a
                  href={`?sistema=espiral&lojaEspiral=1&ficha=${encodeURIComponent(id)}`}
                >
                  Loja
                </a>
                <a
                  href={`?sistema=espiral&transformacao=1&ficha=${encodeURIComponent(id)}`}
                >
                  Evolução
                </a>
                <button
                  type="button"
                  onClick={() => {
                    exportSheet();
                    setMobileMenuOpen(false);
                  }}
                >
                  Exportar ficha
                </button>
              </div>
            </nav>
          )}
        </div>
      )}
      <main className="es-main">
        <div className="es-breadcrumb">
          ARQUIVO PESSOAL <span>/</span>{" "}
          {protocol ? "INVESTIGADOR" : id === "principal" ? "001" : id}{" "}
          <span>/</span> FICHA
        </div>
        <div
          className={protocol ? "pd-sheet-workspace" : "pd-legacy-workspace"}
        >
          <section className="es-hero">
            <aside className="es-attribute-rail" aria-label="Atributos" ref={setRailHost}>
              {portraitPhase !== "prepare" && renderAttributeRail()}
            </aside>
            <div
              className="es-hero-art"
              data-roll-phase={portraitPhase || undefined}
              data-portrait={
                showBody ? "body" : sheet.profileImage ? "profile" : "empty"
              }
              data-sanity-active={!protocol && Number(sheet.sanity) <= 5}
              data-hope-active={!protocol && Number(sheet.hope) <= 5}
              style={{
                ...(protocol && portraitPlacementStyle(sheet, portraitTheme)),
                "--es-sanity-turn": `${Number(sheet.sanity) === 0 ? 2 : Number(sheet.sanity) < 5 ? 6 : 12}s`,
                "--es-hope-turn": `${Number(sheet.hope) === 0 ? 2 : Number(sheet.hope) < 5 ? 6 : 12}s`,
              }}
            >
              {protocol && (
                <PortraitThemeBackdrop
                  theme={portraitTheme}
                  customColors={sheet.customPrideFlag}
                />
              )}
              {protocol && (
                <PavorPortrait
                  pavor={{
                    active: Boolean(sheet.oppositionPressure?.intensity),
                    sides: sheet.oppositionPressure?.intensity,
                  }}
                  symbolSrc={portraitTheme.symbolSrc}
                />
              )}
              {protocol && (
                <ProtocolMindEffects
                  symbol={portraitTheme.symbol}
                  sanity={sheet.sanity}
                  hope={sheet.hope}
                  messages={sheet.esperancaMensagens}
                />
              )}
              <Spiral
                symbolSrc={protocol ? portraitTheme.symbolSrc : undefined}
              />
              {!protocol && Number(sheet.hope) <= 5 && (
                <Spiral className="es-hope-spiral" />
              )}
              <div
                className="es-profile-photo-shell"
                style={{
                  "--portrait-focus": portraitFocus + "%",
                  "--portrait-inset": (100 - portraitZoom) / 2 + "%",
                }}
                data-sanity={
                  sheet.sanity === 0
                    ? "empty"
                    : sheet.sanity < 5
                      ? "low"
                      : sheet.sanity === 5
                        ? "half"
                        : "stable"
                }
                data-hope={
                  sheet.hope === 0
                    ? "empty"
                    : sheet.hope < 5
                      ? "low"
                      : sheet.hope === 5
                        ? "half"
                        : "stable"
                }
              >
                <Portrait
                  className="es-profile-photo"
                  {...(dossier
                    ? {}
                    : {
                        type: "button",
                        onClick: () => profileInput.current?.click(),
                        "aria-label": "Escolher foto de perfil",
                        title: "Escolher foto de perfil",
                      })}
                >
                  {showBody ? (
                    <img
                      src={sheet.tabletopTokenImage}
                      alt={`Retrato de ${sheet.name || "personagem"}`}
                    />
                  ) : sheet.profileImage ? (
                    <AnimatedTokenImage
                      animation={sheet.profileTokenAnimation}
                      src={sheet.profileImage}
                      fit={widePortrait ? "cover" : "contain"}
                      overscan={widePortrait ? 1 : 1.12}
                      alt={`Retrato de ${sheet.name || "personagem"}`}
                    />
                  ) : (
                    <span>
                      {(sheet.name || "?").trim().slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </Portrait>
                {!dossier && (
                  <span className="es-profile-upload" aria-hidden="true">
                    Trocar foto
                  </span>
                )}
                <input
                  ref={profileInput}
                  id="espiral-profile-photo"
                  hidden={dossier}
                  className="es-profile-input"
                  type="file"
                  accept="image/*"
                  aria-label="Trocar foto"
                  onChange={importProfileImage}
                />
              </div>
              {dossier && (
                <div className="pd-portrait-roll" ref={setRollHost} />
              )}
            </div>
            <div className="es-hero-vitals">
              {protocol && (
                <section className="pd-defense-compact" aria-label="Defesa">
                  <div>
                    <Icon path={mdiRunFast} aria-hidden="true" />
                    <span>Esquiva</span>
                    <button
                      type="button"
                      className="pd-defense-dice"
                      disabled={rolling}
                      aria-label="Rolar Esquiva com Sentido"
                      onClick={() => rollDefense(true)}
                    >
                      <span aria-hidden="true">
                        <EspiralDie sides={defenseDieSides} />
                        <EspiralDie sides={defenseDieSides} />
                      </span>
                    </button>
                  </div>
                  <div>
                    <Icon path={mdiShieldOutline} aria-hidden="true" />
                    <span>Defesa Natural</span>
                    <button
                      type="button"
                      className="pd-defense-dice"
                      disabled={rolling}
                      aria-label="Rolar Defesa Natural com Sentido"
                      onClick={() => rollDefense(false)}
                    >
                      <span aria-hidden="true">
                        <EspiralDie sides={defenseDieSides} />
                      </span>
                    </button>
                  </div>
                  <div>
                    <Icon path={mdiShieldHalfFull} aria-hidden="true" />
                    <span>Bloqueio</span>
                    <strong>{protocolDefense.block}</strong>
                  </div>
                </section>
              )}
              {(!protocol || integrityCritical) && (
                <div
                  className={`es-integrity-status ${integrityCritical ? "is-critical" : ""}`}
                >
                  {!protocol && (
                    <div className="hero-vital hero-integrity">
                      <div className="hero-integrity-heading">
                        <span>INTEGRIDADE</span>
                        <strong>
                          <Counter
                            label="Integridade"
                            value={sheet.integrity}
                            max={maximum}
                            onChange={(v) => update("integrity", v)}
                          />{" "}
                          / {maximum}
                        </strong>
                      </div>
                      <div>
                        <i
                          style={{
                            width: `${(sheet.integrity / maximum) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                  {integrityCritical && (
                    <div
                      className="es-survival-failures"
                      aria-label="Falhas de sobrevivência"
                    >
                      <span>Falhas de sobrevivência</span>
                      <Counter
                        label="Falhas de sobrevivência"
                        value={sheet.failures}
                        max={3}
                        onChange={(v) => update("failures", v)}
                      />
                      <button
                        type="button"
                        className="es-survival-roll"
                        aria-label="Rolar sobrevivência: Pulso + Propósito"
                        title="Tentar continuar vivo · Pulso + Propósito"
                        disabled={rolling || Number(sheet.failures) >= 3}
                        onClick={() => roll("Propósito", "pulso")}
                      >
                        <Icon
                          path={mdiHeartPulse}
                          size={0.85}
                          aria-hidden="true"
                        />
                      </button>
                      <small>
                        {Number(sheet.failures) >= 3
                          ? "3 falhas: o personagem morre."
                          : `${sheet.failures}/3 · Estado crítico`}
                      </small>
                    </div>
                  )}
                </div>
              )}
              <SanityMeter
                key={id}
                value={sheet.sanity}
                maximum={protocol ? (sheet.sanityMax ?? 10) : 10}
                protocol={protocol}
                dossier={dossier}
                onChange={value => update("sanity", value)}
              />
              <div
                className="hero-vital hero-hope"
                data-state={
                  sheet.hope === 0
                    ? "empty"
                    : sheet.hope < 5
                      ? "low"
                      : sheet.hope === 5
                        ? "half"
                        : "stable"
                }
              >
                <div className="hero-dots">
                  <span>ESPERANÇA</span>

                  {protocol && sheet.hope === 0 && (
                    <span className="pd-reserve-condition" role="status">
                      Desamparo
                    </span>
                  )}
                  {Array.from({ length: 10 }, (_, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={"Esperança " + (i + 1)}
                      aria-pressed={i < sheet.hope}
                      className={i < sheet.hope ? "on" : ""}
                      onClick={() => update("hope", i < sheet.hope ? i : i + 1)}
                    />
                  ))}
                </div>
              </div>
            </div>
            {protocol && (
              <PavorControls
                sheet={sheet}
                setSheet={setSheet}
                rolling={rolling}
              />
            )}
            {!dossier && (
              <button className="es-edit" onClick={toggleIdentity}>
                {editing ? "Fechar edição" : "Editar identidade"} <span>↗</span>
              </button>
            )}
          </section>
          <div className="pd-sheet-right">
            {embedded && !protocol && (
              <div className="es-embedded-defense">{defenseCard}</div>
            )}
            <input
              ref={tabletopTokenInput}
              type="file"
              aria-label="Enviar imagem de corpo inteiro"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={importTabletopToken}
              hidden
            />
            {editing && (
              <section className="es-editor">
                <Field
                  label="Nome do personagem"
                  value={sheet.name}
                  onChange={(v) => update("name", v)}
                  placeholder="Como você se chama?"
                />
                <Field
                  label="Ocupação"
                  value={sheet.occupation}
                  onChange={(v) => update("occupation", v)}
                />
                <Field
                  label="Jogador"
                  value={sheet.player}
                  onChange={(v) => update("player", v)}
                />
                <Field
                  label="Pronome"
                  value={sheet.pronoun || ""}
                  onChange={(v) => update("pronoun", v)}
                  placeholder="Ex.: ela/dela"
                />
                <Field
                  label="Idade"
                  value={sheet.age}
                  onChange={(v) => update("age", v)}
                />
                <label className="es-field">
                  <span>Vertente</span>
                  <select
                    value={sheet.vertente}
                    onChange={(e) => update("vertente", e.target.value)}
                  >
                    {Object.keys(VERTENTES).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className={
                    dossier ? "pd-upload-portrait" : "es-profile-upload"
                  }
                  onClick={() => profileInput.current?.click()}
                >
                  {sheet.profileImage
                    ? "Trocar foto de perfil"
                    : "Adicionar foto de perfil"}
                </button>
                {dossier && sheet.profileImage && sheet.tabletopTokenImage && (
                  <label className="es-field">
                    <span>Retrato na ficha</span>
                    <select
                      value={showBody ? "body" : "profile"}
                      onChange={(event) =>
                        update("portraitSource", event.target.value)
                      }
                    >
                      <option value="profile">Foto de perfil</option>
                      <option value="body">Corpo inteiro</option>
                    </select>
                  </label>
                )}
                {widePortrait && !showBody && sheet.profileImage && (
                  <>
                    <label className="es-field">
                      <span>Posição horizontal da foto</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={100 - portraitFocus}
                        onChange={(event) =>
                          update(
                            "portraitFocus",
                            100 - event.target.valueAsNumber,
                          )
                        }
                      />
                    </label>
                    <label className="es-field">
                      <span>Zoom da foto · {portraitZoom}%</span>
                      <input
                        type="range"
                        min="100"
                        max="160"
                        value={portraitZoom}
                        onChange={(event) =>
                          update("portraitZoom", event.target.valueAsNumber)
                        }
                      />
                    </label>
                  </>
                )}
                <div className="es-tabletop-token-field">
                  <div>
                    <span>Imagem de corpo inteiro</span>
                    <small>
                      Retrato vertical do personagem. Prefira PNG com fundo
                      transparente.
                    </small>
                  </div>
                  <button
                    type="button"
                    disabled={tokenUploading}
                    className="es-tabletop-token-preview"
                    onClick={() => tabletopTokenInput.current?.click()}
                  >
                    {sheet.tabletopTokenImage ? (
                      <img
                        src={sheet.tabletopTokenImage}
                        alt="Personagem de corpo inteiro"
                      />
                    ) : (
                      <span>Adicionar imagem</span>
                    )}
                  </button>
                  <div className="es-tabletop-token-actions">
                    <button
                      type="button"
                      disabled={tokenUploading}
                      onClick={() => tabletopTokenInput.current?.click()}
                    >
                      {tokenUploading
                        ? "Enviando imagem…"
                        : sheet.tabletopTokenImage
                          ? "Trocar imagem"
                          : "Escolher imagem"}
                    </button>
                    {sheet.tabletopTokenImage && (
                      <button
                        type="button"
                        disabled={tokenUploading}
                        onClick={() => update("tabletopTokenImage", "")}
                      >
                        Remover
                      </button>
                    )}
                  </div>
                  {tokenUploadStatus && (
                    <p className="es-token-upload-status" role="status">
                      {tokenUploadStatus}
                    </p>
                  )}
                </div>
                <label className="es-field">
                  <span>Momento da ficha</span>
                  <select
                    value={sheet.phase}
                    onChange={(e) => update("phase", e.target.value)}
                  >
                    <option value="creation">Criação</option>
                    <option value="campaign">Campanha / adaptação</option>
                  </select>
                </label>
              </section>
            )}
            <nav className="es-tabs" aria-label="Seções da ficha">
              {[
                "Visão geral",
                "Corpo & marcas",
                "Habilidades",
                "Inventário",
                "Anotações",
                ...(protocol ? ["Relacionamentos"] : []),
                "Background",
                "Personalização",
              ].map((name, i) => (
                <button
                  key={name}
                  aria-current={tab === name ? "page" : undefined}
                  onClick={() => setTab(name)}
                >
                  <span>0{i + 1}</span>
                  {name}
                </button>
              ))}
            </nav>
            <div
              className={`es-layout ${protocol && tab === "Visão geral" ? "pd-resource-layout" : ""} ${tab === "Background" ? "es-layout-background" : ""}`}
            >
              {protocol && tab === "Visão geral" && (
                <aside
                  className="pd-equipment-sidebar"
                  aria-label="Arsenal do personagem"
                >
                  <button
                    className="pd-kit-toggle"
                    type="button"
                    aria-expanded={arsenalOpen}
                    onClick={() => setArsenalOpen((open) => !open)}
                  >
                    Arsenal{" "}
                    <span aria-hidden="true">{arsenalOpen ? "−" : "+"}</span>
                  </button>
                  {arsenalOpen ? (
                    combatKit
                  ) : (
                    <div className="pd-kit-summary">
                      {selectedGear.map((item, index) => (
                        <span key={index}>{item.name || "Sem nome"}</span>
                      ))}
                      {!selectedGear.length && (
                        <small>Nenhum item selecionado</small>
                      )}
                    </div>
                  )}

                </aside>
              )}
              <div className="es-content">
                {tab === "Visão geral" && (
                  <>
                    {(integrityCritical ||
                      (!protocol &&
                        (sheet.sanity === 0 || sheet.hope === 0))) && (
                      <p className="es-alert">
                        {integrityCritical &&
                          "Estado crítico: teste Pulso + Propósito ao fim da rodada. "}
                        {!protocol &&
                          sheet.sanity === 0 &&
                          "Sanidade zero: Ruptura imediata; Controle Mental recebe +1⬡6 de Pressão. "}
                        {!protocol &&
                          sheet.hope === 0 &&
                          "Esperança esgotada: consulte as consequências com o mestre."}
                      </p>
                    )}
                    <SectionTitle
                      number="02"
                      title={protocol ? "Perícias" : "Recursos"}
                      aside={protocol ? null : "O QUE A EXPERIÊNCIA DEIXOU"}
                    >
                      {protocol && (
                        <div className="pd-skill-actions">
                          {history[0]?.resolution === "opposition" && (
                            <button
                              type="button"
                              onClick={() => showRollResult()}
                            >
                              {oppositionSummary(history[0])}
                            </button>
                          )}
                        </div>
                      )}
                    </SectionTitle>
                    {protocol ? (
                      <OppositionSkills
                        evolutionId={id}
                        sheet={sheet}
                        setSheet={setSheet}
                        disabled={rolling}
                        onRoll={(name) => prepareRoll({ label: name, attribute })}
                      />
                    ) : (
                      <>
                        {" "}
                        <div className="es-resources">
                          {RESOURCES.map((name, i) => (
                            <div className="es-resource" key={name}>
                              <button
                                type="button"
                                className="es-resource-roll"
                                aria-label={`Rolar ${name}`}
                                title={`Escolher atributo para rolar ${name}`}
                                onClick={() => {
                                  setResourceToRoll(name);
                                  setAttributeToRoll(attribute);
                                }}
                                disabled={rolling}
                              >
                                <span
                                  className="es-resource-die"
                                  aria-hidden="true"
                                >
                                  <i />
                                  <i />
                                  <i />
                                  <i />
                                </span>
                              </button>
                              <button
                                className={`es-resource-name ${resource === name ? "active" : ""}`}
                                onClick={() => setResource(name)}
                              >
                                {protocol && (
                                  <small className="pd-resource-attribute">
                                    {ATTRIBUTES[attribute].name}
                                  </small>
                                )}
                                {name}
                                {i >= 12 && <small>RESISTÊNCIA</small>}
                              </button>
                              {(() => {
                                const permanentGrade =
                                  Number(sheet.resources[name]) +
                                  (protocol
                                    ? occupationTraining(sheet, name)
                                    : 0);
                                const temporaryGrade = temporaryGradeFor(name);
                                const temporaryRolls = temporaryBonusesFor(name)
                                  .map((bonus) => bonus.rollsRemaining)
                                  .join(", ");
                                return (
                                  <>
                                    <button
                                      type="button"
                                      className="es-resource-grade"
                                      aria-label={`Adicionar grau temporário a ${name}`}
                                      title="Adicionar +1 grau temporário"
                                      onClick={() =>
                                        addTemporaryResourceGrade(name)
                                      }
                                    >
                                      <span>
                                        {
                                          ["0", "I", "II", "III", "IV"][
                                            permanentGrade
                                          ]
                                        }{" "}
                                        · {GRADES[permanentGrade]}
                                      </span>

                                      {protocol &&
                                        occupationTraining(sheet, name) > 0 && (
                                          <small>TREINAMENTO DA OCUPAÇÃO</small>
                                        )}
                                      {temporaryGrade > 0 && (
                                        <small>
                                          +{temporaryGrade} TEMP. ·{" "}
                                          {temporaryRolls} teste(s)
                                        </small>
                                      )}
                                    </button>

                                    <span
                                      className="es-resource-dots"
                                      aria-hidden="true"
                                    >
                                      {[1, 2, 3, 4].map((n) => (
                                        <i
                                          key={n}
                                          className={
                                            n <= permanentGrade
                                              ? "filled"
                                              : n <=
                                                  permanentGrade +
                                                    temporaryGrade
                                                ? "temporary"
                                                : ""
                                          }
                                        />
                                      ))}
                                    </span>
                                  </>
                                );
                              })()}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    {!protocol && combatKit}
                    {!protocol && sheet.phase === "creation" && (
                      <details className="es-rules">
                        <summary>
                          Distribuição inicial{" "}
                          <span>
                            {budget.spent}/6 atributos · {budget.resourceSpent}
                            /10 recursos
                          </span>
                        </summary>
                        {budget.messages.map((m) => (
                          <p key={m}>{m}</p>
                        ))}
                        <p>
                          Escolha duas habilidades. Controle Mental e Propósito
                          começam em Grau I, fora dos 10 pontos de Recursos
                          convencionais.
                        </p>
                      </details>
                    )}
                  </>
                )}
                {tab === "Corpo & marcas" && renderInjuryContent()}
                {tab === "Habilidades" && (
                  <>
                    <SectionTitle
                      number="04"
                      title="O que você aprendeu"
                      aside="VERTENTE & HABILIDADES"
                    />
                    <div className="es-rule-card">
                      <span className="es-eyebrow">
                        {sheet.vertente} · NÍVEL{" "}
                        {["I", "II", "III"][vertenteLevel - 1]}
                      </span>
                      <h3>{vertenteAbility.nome}</h3>
                      <p>
                        <EspiralDice
                          value={vertenteAbility.niveis[vertenteLevel - 1]}
                        />
                      </p>
                    </div>
                    {acquiredAbilities.length > 0 && (
                      <section className="es-acquired-abilities">
                        <div className="es-acquired-heading">
                          <span>TRANSFORMAÇÃO</span>
                          <strong>
                            {acquiredAbilities.length}{" "}
                            {acquiredAbilities.length === 1
                              ? "HABILIDADE ADQUIRIDA"
                              : "HABILIDADES ADQUIRIDAS"}
                          </strong>
                        </div>
                        <div className="es-acquired-grid">
                          {acquiredAbilities.map((ability) => {
                            const source = HABILIDADES_ESPIRAL[
                              ability.category
                            ]?.find((item) => item[0] === ability.name);
                            const level = Math.max(
                              1,
                              Math.min(3, Number(ability.level) || 1),
                            );
                            const details = niveisHabilidade(ability) || [
                              source?.[2] || "",
                              "",
                              "",
                            ];
                            const cost = ability.hope ||
                              CUSTOS_ESPERANCA_HABILIDADES[ability.name] || [
                                0, 0,
                              ];
                            const dots = (amount) =>
                              amount ? "૦".repeat(amount) : "—";
                            return (
                              <article
                                className="es-acquired-card"
                                key={ability.id}
                              >
                                <header>
                                  <span>
                                    {ability.category} · AÇÃO{" "}
                                    {(
                                      ability.action ||
                                      source?.[1] ||
                                      "Livre"
                                    ).toUpperCase()}
                                  </span>
                                  <strong>
                                    NÍVEL {["I", "II", "III"][level - 1]}
                                  </strong>
                                </header>
                                <h3>{darknessAbilityName(ability.name)}</h3>
                                <div
                                  className="es-ability-dots"
                                  aria-label={`Nível ${level}`}
                                >
                                  {[1, 2, 3].map((itemLevel) => (
                                    <i
                                      className={
                                        itemLevel <= level ? "filled" : ""
                                      }
                                      key={itemLevel}
                                    />
                                  ))}
                                </div>
                                <div className="es-acquired-levels">
                                  {details.map((detail, index) => {
                                    const detailLevel = index + 1;
                                    return (
                                      <section
                                        className={`${detailLevel <= level ? "unlocked" : "locked"} ${detailLevel === level ? "current" : ""}`}
                                        key={`${ability.id}-level-${detailLevel}`}
                                      >
                                        <strong>
                                          NÍVEL {["I", "II", "III"][index]}
                                        </strong>
                                        <p>
                                          <EspiralDice value={detail} />
                                        </p>
                                      </section>
                                    );
                                  })}
                                </div>
                                <footer>
                                  <span>CUSTO DE ESPERANÇA</span>
                                  <b>
                                    {cost[0]
                                      ? `${dots(cost[0])} FALHA / ${dots(cost[1])} IMPASSE`
                                      : "— SEM CUSTO"}
                                  </b>
                                </footer>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {!protocol && (
                      <p className="es-help">
                        Quando houver custo, o teste de Propósito determina a
                        perda de Esperança: primeiro valor na falha, segundo no
                        impasse, zero no sucesso. A habilidade acontece
                        independentemente do resultado.
                      </p>
                    )}
                  </>
                )}
                {tab === "Inventário" && (
                  <>
                    <SectionTitle
                      number="04"
                      title="O que você carrega"
                      aside="EQUIPAMENTO & PERTENCES"
                    />
                    <section
                      className="es-inventory"
                      aria-label="Inventário pessoal"
                    >
                      <header className="es-inventory-heading">
                        <div>
                          <span>Inventário pessoal</span>
                          <p>
                            Selecione um item para consultar todos os dados
                            disponíveis.
                          </p>
                        </div>
                        <strong>
                          {inventarioVisual.length} / {inventorySlotCount}
                        </strong>
                      </header>
                      <div className="es-inventory-layout">
                        <div
                          className="es-inventory-grid"
                          aria-label="Itens do inventário"
                        >
                          {Array.from(
                            { length: inventorySlotCount },
                            (_, index) => {
                              const item = inventarioVisual[index];
                              if (!item)
                                return (
                                  <span
                                    className="es-inventory-slot es-inventory-slot-empty"
                                    aria-hidden="true"
                                    key={`empty-${index}`}
                                  >
                                    <i />
                                  </span>
                                );
                              const selected =
                                selectedInventoryItem?.key === item.key;
                              return (
                                <button
                                  type="button"
                                  className={`es-inventory-slot ${selected ? "is-selected" : ""}`}
                                  aria-label={`${item.name}, ${item.summary}`}
                                  aria-pressed={selected}
                                  onClick={() =>
                                    setSelectedInventoryKey(item.key)
                                  }
                                  key={item.key}
                                >
                                  <span className="es-inventory-slot-icon">
                                    <InventoryIcon item={item} />
                                  </span>
                                  <span className="es-inventory-slot-name">
                                    {item.name}
                                  </span>
                                  {item.quantity > 1 && (
                                    <small>{item.quantity}</small>
                                  )}
                                </button>
                              );
                            },
                          )}
                        </div>
                        <article
                          className="es-inventory-detail"
                          aria-label="Detalhes do item"
                          aria-live="polite"
                        >
                          {selectedInventoryItem ? (
                            <>
                              <header>
                                <span
                                  className="es-inventory-detail-icon"
                                  aria-hidden="true"
                                >
                                  <InventoryIcon
                                    item={selectedInventoryItem}
                                    size={3.25}
                                  />
                                </span>
                                <div>
                                  <small>
                                    {inventoryCategoryName(
                                      selectedInventoryItem.category,
                                      selectedInventoryItem.kind,
                                    )}
                                  </small>
                                  <h3>{selectedInventoryItem.name}</h3>
                                </div>
                              </header>
                              {selectedInventoryItem.description && (
                                <p>{selectedInventoryItem.description}</p>
                              )}
                              {selectedInventoryItem.properties.length > 0 && (
                                <dl>
                                  {selectedInventoryItem.properties.map(
                                    (property) => (
                                      <div key={property.label}>
                                        <dt>{property.label}</dt>
                                        <dd>
                                          {
                                            <EspiralDice
                                              value={property.value}
                                            />
                                          }
                                        </dd>
                                      </div>
                                    ),
                                  )}
                                </dl>
                              )}
                            </>
                          ) : (
                            <div className="es-inventory-detail-empty">
                              <span>Nenhum item carregado</span>
                              <p>
                                Itens adicionados pela Loja da Helena aparecerão
                                aqui com seus detalhes.
                              </p>
                            </div>
                          )}
                        </article>
                      </div>
                    </section>
                  </>
                )}
                {tab === "Background" && (
                  <section
                    className="es-background-page pd-background-document"
                    aria-label="Background do personagem"
                  >
                    <div className="es-background-copy">
                      <header>
                        <span className="es-eyebrow">
                          ARQUIVO PESSOAL · BACKGROUND
                        </span>
                        <h2>
                          {sheet.name || "Quem era você antes de tudo mudar?"}
                        </h2>
                        <p>
                          Registre a pessoa por trás da ficha: sua história,
                          suas marcas e aquilo que ainda a conecta ao mundo.
                        </p>
                      </header>
                      <div
                        className="es-background-facts"
                        aria-label="Informações do personagem"
                      >
                        <div>
                          <span>Ocupação</span>
                          <strong>{sheet.occupation || "Não definida"}</strong>
                        </div>
                        <div>
                          <span>Vertente</span>
                          <strong>{sheet.vertente || "Não definida"}</strong>
                        </div>
                        <div>
                          <span>Idade</span>
                          <strong>{sheet.age || "Não definida"}</strong>
                        </div>
                        <div>
                          <span>Pronomes</span>
                          <strong>{sheet.pronoun || "Não definidos"}</strong>
                        </div>
                      </div>
                      <label className="es-background-field">
                        <span>Quem é esta pessoa?</span>
                        <textarea
                          value={sheet.backgroundDescription || ""}
                          onChange={(event) =>
                            update("backgroundDescription", event.target.value)
                          }
                          placeholder="Aparência, personalidade, hábitos, medos e a impressão que deixa nos outros."
                        />
                      </label>
                      <label className="es-background-field es-background-field-long">
                        <span>O que aconteceu antes?</span>
                        <textarea
                          value={sheet.backgroundHistory || ""}
                          onChange={(event) =>
                            update("backgroundHistory", event.target.value)
                          }
                          placeholder="Conte os acontecimentos, perdas e escolhas que trouxeram o personagem até aqui."
                        />
                      </label>
                      <label className="es-background-field">
                        <span>Vínculos importantes</span>
                        <textarea
                          value={sheet.backgroundConnections || ""}
                          onChange={(event) =>
                            update("backgroundConnections", event.target.value)
                          }
                          placeholder="Pessoas, lugares, promessas e dívidas que ainda importam."
                        />
                      </label>
                    </div>
                    <aside className="es-background-portrait">
                      <div className="es-background-portrait-heading">
                        <span className="es-eyebrow">IMAGEM DO PERSONAGEM</span>
                        <strong>Corpo inteiro</strong>
                      </div>
                      <button
                        type="button"
                        className={`es-background-portrait-frame ${sheet.tabletopTokenImage ? "has-image" : ""}`}
                        disabled={tokenUploading}
                        onClick={() => tabletopTokenInput.current?.click()}
                        aria-label={
                          sheet.tabletopTokenImage
                            ? "Trocar imagem de corpo inteiro"
                            : "Adicionar imagem de corpo inteiro"
                        }
                      >
                        {sheet.tabletopTokenImage ? (
                          <img
                            src={sheet.tabletopTokenImage}
                            alt={`Corpo inteiro de ${sheet.name || "personagem"}`}
                          />
                        ) : (
                          <span>
                            <b>Adicionar imagem</b>
                            <small>
                              PNG com fundo transparente funciona melhor
                            </small>
                          </span>
                        )}
                      </button>
                      <div className="es-background-portrait-actions">
                        <button
                          type="button"
                          disabled={tokenUploading}
                          onClick={() => tabletopTokenInput.current?.click()}
                        >
                          {tokenUploading
                            ? "Enviando imagem…"
                            : sheet.tabletopTokenImage
                              ? "Trocar imagem"
                              : "Escolher imagem"}
                        </button>
                        {sheet.tabletopTokenImage && (
                          <button
                            type="button"
                            disabled={tokenUploading}
                            onClick={() => update("tabletopTokenImage", "")}
                          >
                            Remover
                          </button>
                        )}
                      </div>

                      <p>
                        Use uma composição vertical, de preferência mostrando o
                        personagem dos pés à cabeça.
                      </p>
                      {tokenUploadStatus && (
                        <p className="es-token-upload-status" role="status">
                          {tokenUploadStatus}
                        </p>
                      )}
                    </aside>
                    <div className="pd-background-story">
                      <CharacterStory sheet={sheet} setSheet={setSheet} />
                    </div>
                  </section>
                )}
                {protocol && tab === "Relacionamentos" && (
                  <Relationships
                    sheet={sheet}
                    setSheet={setSheet}
                    rollDie={randomDie}
                    sheetId={`espiral:${id}`}
                    campaign={campaign}
                    originalSheetId={fichaDarkness}
                  />
                )}
                {tab === "Anotações" && (
                  <>
                    <SectionTitle
                      number="06"
                      title="Para não esquecer"
                      aside="MEMÓRIA & IDENTIDADE"
                    />
                    <label className="es-writing">
                      <span>Seu motivo para continuar</span>
                      <textarea
                        className="es-short-text"
                        value={sheet.purpose}
                        onChange={(e) => update("purpose", e.target.value)}
                        placeholder="Quem ou o que ainda faz você seguir em frente?"
                      />
                    </label>
                    <label className="es-writing">
                      <span>Notas da história</span>
                      <textarea
                        value={sheet.notes}
                        onChange={(e) => update("notes", e.target.value)}
                        placeholder="Vínculos, pistas, perdas. As coisas que permanecem."
                      />
                    </label>
                  </>
                )}
                {tab === "Personalização" && (
                  <>
                    <SectionTitle
                      number="07"
                      title="Personalização"
                      aside="CORES DA FICHA"
                    />
                    {protocol && (
                      <SheetThemeGallery sheet={sheet} setSheet={setSheet} />
                    )}
                    <section
                      className="es-theme-panel"
                      aria-label="Personalização das cores da ficha"
                    >
                      <div>
                        <span className="es-eyebrow">TEMA VISUAL</span>
                        <h3>As cores que acompanham a sua história.</h3>
                        <p>
                          Escolha as cores da ficha. As alterações são salvas
                          somente nesta personagem.
                        </p>
                      </div>
                      <div className="pd-theme-customization">
                        <div className="es-theme-grid">
                          {[
                            ["primaria", "Cor primária"],
                            ["secundaria", "Cor secundária"],
                            ["texto", "Cor do texto"],
                            ["fundo", "Cor do fundo"],
                            ["borda", "Cor da borda"],
                          ].map(([campo, rotulo]) => (
                            <div
                              className={`es-theme-color ${themeColorField === campo ? "is-selected" : ""}`}
                              key={campo}
                            >
                              <button
                                type="button"
                                className="pd-theme-select"
                                aria-label={`Editar ${rotulo.toLowerCase()}`}
                                aria-pressed={themeColorField === campo}
                                onClick={() => setThemeColorField(campo)}
                              >
                                <span>{rotulo}</span>
                                <i
                                  aria-hidden="true"
                                  style={{
                                    background:
                                      sheet.temaFicha?.[campo] ||
                                      TEMA_PADRAO_ESPIRAL[campo],
                                  }}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => restaurarCorPadrao(campo)}
                              >
                                Restaurar
                              </button>
                            </div>
                          ))}
                        </div>
                        <aside
                          className="pd-theme-palette"
                          aria-label="Paleta de personalização"
                        >
                          <DarknessColorPicker
                            label={
                              {
                                primaria: "Cor primária",
                                secundaria: "Cor secundária",
                                texto: "Cor do texto",
                                fundo: "Cor do fundo",
                                borda: "Cor da borda",
                              }[themeColorField]
                            }
                            value={
                              sheet.temaFicha?.[themeColorField] ||
                              TEMA_PADRAO_ESPIRAL[themeColorField]
                            }
                            onChange={(value) =>
                              atualizarTemaFicha(themeColorField, value)
                            }
                          />
                        </aside>
                      </div>
                      <button
                        type="button"
                        className="es-theme-reset"
                        onClick={restaurarTemaPadrao}
                      >
                        Restaurar tema padrão
                      </button>
                    </section>
                  </>
                )}
              </div>
              {!protocol && tab !== "Background" && (
                <aside className="es-sidebar">
                  {!embedded && defenseCard}
                  <section
                    className={`es-roll-panel ${protocol ? "pd-roll-tools" : ""}`}
                  >
                    <div className="es-eyebrow">
                      {protocol ? "CONTROLE DE TESTES" : "DIANTE DO INCERTO"}{" "}
                      <span>↗</span>
                    </div>
                    <h2>{protocol ? "Preparar teste" : "Faça sua escolha."}</h2>
                    {!protocol && <p>A intenção vem antes dos dados.</p>}

                    {!difficultyLocked && scene && rollContext && (
                      <SceneDifficultySelector
                        scene={scene}
                        enemies={sceneEnemies}
                        selected={rollContext.id}
                        readOnly={difficultyLocked}
                        onChange={onRollContextChange}
                      />
                    )}
                    {protocol && (
                      <details className="pd-test-help">
                        <summary>4+ = êxito · máximo de 6 dados</summary>
                        <p>
                          {difficulty} êxito(s) ·{" "}
                          {PROTOCOL_DIFFICULTIES[difficulty - 1]}
                        </p>
                        <p>
                          Atributo + grau do Recurso + bônus. Dados adicionais e
                          Pressão também ocupam a reserva.
                        </p>
                      </details>
                    )}
                    {protocol && sheet.occupationBenefit?.type === "bonus" && (
                      <label className="pd-occupation-toggle">
                        <input
                          type="checkbox"
                          checked={occupationBonusActive}
                          onChange={(event) =>
                            setOccupationBonusActive(event.target.checked)
                          }
                        />
                        Aplicar +1 dado da ocupação:{" "}
                        {sheet.occupationBenefit.condition}
                      </label>
                    )}
                    {protocol && sheet.relationshipBonus && (
                      <label className="pd-relation-bonus-note">
                        <input
                          type="checkbox"
                          checked={useRelationshipBonus}
                          onChange={(event) =>
                            setUseRelationshipBonus(event.target.checked)
                          }
                        />
                        Aplicar relação com {sheet.relationshipBonus.name} · +{" "}
                        <EspiralDie sides={sheet.relationshipBonus.sides} />{" "}
                        apenas em teste relacionado à pessoa.
                      </label>
                    )}
                    <div className="es-roll-numbers">
                      {!difficultyLocked && !rollContext && (
                        <>
                          <Field
                            label="Dificuldade"
                            type="number"
                            min={protocol ? 1 : 2}
                            max={protocol ? 5 : 30}
                            value={difficulty}
                            onChange={(v) =>
                              setDifficulty(
                                Math.max(
                                  protocol ? 1 : 2,
                                  clamp(v, protocol ? 5 : 30),
                                ),
                              )
                            }
                          />
                        </>
                      )}
                      {!protocol && (
                        <Field
                          label={
                            <>
                              Bônus / penalidade <DieGlyph sides={6} />
                            </>
                          }
                          type="number"
                          min="-10"
                          max="10"
                          value={modifier}
                          onChange={(v) =>
                            setModifier(
                              Math.max(-10, Math.min(10, Number(v) || 0)),
                            )
                          }
                        />
                      )}
                    </div>
                    {!protocol && (
                      <details className="pd-test-extras" open>
                        <summary>
                          Dados adicionais
                          {protocol && extraDiceCount > 0
                            ? ` · ${extraDiceCount}`
                            : ""}
                        </summary>
                        {!protocol && (
                          <div className="es-pressure">
                            <div>
                              <span>Pressão</span>
                              <small>
                                Dados adicionais <DieGlyph sides={6} />
                              </small>
                            </div>
                            <Counter
                              label="Dados de Pressão"
                              value={sheet.pressure}
                              max={protocol ? 5 : 20}
                              onChange={(v) => update("pressure", v)}
                            />
                          </div>
                        )}
                        <div className="es-extra-dice">
                          <div>
                            <span>Dados adicionais</span>
                            <small>Entram na reserva desta rolagem</small>
                          </div>
                          <Counter
                            label="Quantidade de dados adicionais"
                            value={extraDiceCount}
                            max={protocol ? 6 : 20}
                            onChange={setExtraDiceCount}
                          />
                          <label className="es-extra-die-type">
                            <span className="sr-only">
                              Tipo dos dados adicionais
                            </span>
                            <select
                              aria-label="Tipo dos dados adicionais"
                              value={extraDiceSides}
                              onChange={(event) =>
                                setExtraDiceSides(Number(event.target.value))
                              }
                            >
                              {[4, 6, 8, 10, 12].map((sides) => (
                                <option key={sides} value={sides}>
                                  {sides}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </details>
                    )}
                    <details
                      className="pd-test-free"
                      open={!protocol || undefined}
                    >
                      <summary>Rolagem livre</summary>
                      <div className="es-custom-roll">
                        <label className="es-field">
                          <span>Rolagem livre</span>
                          <input
                            aria-label="Fórmula de rolagem livre"
                            value={customFormula}
                            onChange={(event) =>
                              setCustomFormula(event.target.value)
                            }
                            onKeyDown={(event) =>
                              event.key === "Enter" && rollFormula()
                            }
                            placeholder="Ex.: 2⬡6+3"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={rollFormula}
                          disabled={rolling}
                        >
                          Rolar fórmula
                        </button>
                        {formulaError && (
                          <small role="alert">{formulaError}</small>
                        )}
                      </div>
                    </details>
                    {protocol && history[0] && (
                      <div
                        className={`pd-last-roll ${/^Falha/i.test(history[0].outcome || "") ? "is-failure" : ""}`}
                      >
                        <span>Última rolagem</span>
                        <button
                          type="button"
                          disabled={rolling}
                          onClick={() => showRollResult()}
                        >
                          {rolling
                            ? "Rolando…"
                            : history[0].type === "formula"
                              ? `Total ${history[0].total}`
                              : history[0].resolution === "opposition"
                                ? oppositionSummary(history[0])
                                : `${history[0].successes} êxito(s) · ${history[0].outcome}`}
                          <small>Ver dados ↗</small>
                        </button>
                      </div>
                    )}
                    {!protocol && history[0] && (
                      <div className="es-result" role="status">
                        <span className="es-eyebrow">ÚLTIMA ROLAGEM</span>
                        <h3>
                          {history[0].type === "formula" ? (
                            <EspiralDice value={history[0].label} />
                          ) : (
                            history[0].outcome
                          )}
                        </h3>
                        <div className="es-result-dice">
                          {history[0].dice.map((d, i) => (
                            <span
                              className={`${rolling ? "rolling" : ""} ${history[0].successes != null && d >= 4 ? "pd-success-die" : ""}`}
                              key={`d${i}`}
                            >
                              {rolling ? "?" : d}
                            </span>
                          ))}
                          {history[0].pressure.map((d, i) => (
                            <span className="pressure" key={`p${i}`}>
                              {d}
                            </span>
                          ))}
                          {history[0].extra?.map((d, i) => (
                            <span className="extra" key={`e${i}`}>
                              {d}
                            </span>
                          ))}
                        </div>
                        {history[0].type === "formula" ? (
                          <p>
                            Total: {history[0].total}
                            {history[0].modifier
                              ? ` (dados ${history[0].modifier > 0 ? "+" : ""}${history[0].modifier})`
                              : ""}
                          </p>
                        ) : (
                          <>
                            <p>
                              {history[0].successes != null
                                ? "Êxitos"
                                : "Maior"}
                              : {history[0].best}
                              {!difficultyLocked && (
                                <>
                                  {" "}
                                  · Margem: {history[0].margin > 0 ? "+" : ""}
                                  {history[0].margin}
                                </>
                              )}
                            </p>
                            <p>
                              {history[0].stress}
                              {history[0].mastery ? " · Domínio" : ""}
                            </p>
                            {history[0].stress !== "Controle" && (
                              <small>
                                Resolva a consequência de{" "}
                                {history[0].stress.toLowerCase()} com o mestre.
                                Em Ruptura, retire 2 de Sanidade ou Esperança.
                              </small>
                            )}
                          </>
                        )}
                      </div>
                    )}
                    {history.length > 1 && (
                      <details className="es-roll-history">
                        <summary>
                          Histórico de rolagens ({history.length})
                        </summary>
                        {history.slice(1).map((entry) => (
                          <p key={entry.at}>
                            <b>{<EspiralDice value={entry.label} />}</b> ·{" "}
                            {entry.type === "formula"
                              ? `Total ${entry.total}`
                              : `${entry.outcome} (${entry.best}${entry.successes != null ? " êxitos" : ""})`}
                          </p>
                        ))}
                      </details>
                    )}
                  </section>
                  <section className="es-purpose">
                    <span className="es-eyebrow">UM FIO AINDA TE PRENDE.</span>
                    <p>
                      {sheet.purpose ||
                        "O que faz você continuar quando tudo pede para parar?"}
                    </p>
                    <button
                      onClick={() => {
                        setTab("Anotações");
                        setMobilePanel("content");
                      }}
                    >
                      {sheet.purpose
                        ? "Revisitar seu propósito"
                        : "Escrever meu propósito"}{" "}
                      ↗
                    </button>
                  </section>
                </aside>
              )}
            </div>
            {!protocol && remoteReady && !isUnlinkedBlankSheet(sheet) && (
              <button type="button" onClick={() => setDarknessAdaptation(true)}>
                Adaptar ficha para Darkness
              </button>
            )}
            <RefazerFicha sistema="espiral" id={id} sheet={sheet} />
            {!protocol && (
              <details className="es-rules es-settings">
                <summary>
                  Referência de regras & arquivo{" "}
                  <span>
                    {protocol ? (
                      <>
                        <ProtocolLogo /> / REGRAS EM CONSTRUÇÃO
                      </>
                    ) : (
                      "ESPIRAL / PRIMEIRA EDIÇÃO DA FICHA"
                    )}
                  </span>
                </summary>
                {protocol ? (
                  <p>
                    Compare Capacidade e Impulso com Oposição e Tensão. Um total
                    maior gera Sucesso, um empate gera Impasse e um total menor
                    gera Falha. Use no máximo um Impulso e uma Tensão. Pressão
                    ocupa o espaço de Impulso.
                  </p>
                ) : (
                  <p>
                    Atributos e recursos: pp. 7–38. Lesões: pp. 39–48. Vertentes
                    e habilidades: pp. 49–75. Pressão: pp. 145–155.
                  </p>
                )}
                <label className="es-field">
                  <span>
                    Tabela de Integridade (o livro apresenta valores
                    divergentes)
                  </span>
                  <select
                    value={sheet.integrityTable}
                    onChange={(e) => {
                      const table = e.target.value;
                      const next = integrityMax(sheet.attributes.pulso, table);
                      setSheet((p) => ({
                        ...p,
                        integrityTable: table,
                        integrity: clamp(p.integrity + next - maximum, next),
                      }));
                    }}
                  >
                    <option value="creation">30 / 35 / 40 / 45 / 50</option>
                  </select>
                </label>
                <p>
                  Salvamento local por identificador de ficha. Use a exportação
                  para guardar ou transferir seus dados. Os registros do
                  Darkness continuam separados.
                </p>
                <div className="es-file-actions">
                  <button onClick={exportSheet}>Exportar JSON ↗</button>
                  <button onClick={() => fileInput.current.click()}>
                    Importar JSON ↙
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onChange={importSheet}
                  />
                  {!embedded && (
                    <button type="button" onClick={abrirSistemaAnterior}>
                      {fichaDarkness
                        ? "Abrir ficha Darkness ↗"
                        : "Ir para tela inicial ↗"}
                    </button>
                  )}
                </div>
                <p role="status">{notice}</p>
              </details>
            )}
            <footer className="es-footer">
              <span>
                {protocol ? (
                  <ProtocolLogo />
                ) : (
                  <>
                    ESPIRAL <b>/</b> REGISTRO {id === "principal" ? "001" : id}
                  </>
                )}
              </span>
              <span>VOCÊ AINDA ESTÁ AQUI.</span>
            </footer>
          </div>
        </div>
      </main>
      {tabletopOpen && (
        <div
          className="es-roll-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setTabletopOpen(false);
          }}
        >
          <section
            className="es-roll-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Entrar no tabletop"
          >
            <button
              type="button"
              onClick={() => setTabletopOpen(false)}
              aria-label="Fechar seleção de campanha"
            >
              ×
            </button>
            <h2>Entrar no tabletop</h2>
            {tabletopError && <p role="alert">{tabletopError}</p>}
            {!hasEspiralToken(sheet) ? (
              <button
                type="button"
                onClick={() => {
                  setTabletopOpen(false);
                  setEditing(false);
                  setTab("Background");
                }}
              >
                Adicionar imagem de corpo inteiro
              </button>
            ) : (
              <>
                <p>
                  A imagem de corpo inteiro da sua ficha será usada como token.
                </p>
                <PlayerEntry selected={darknessSelected} onSelect={selectDarknessTabletop} />
                {tabletopLoading ? (
                  <p role="status">Carregando campanhas…</p>
                ) : availableCampaigns.length ? (
                  availableCampaigns.map((campaign) => (
                    <button
                      type="button"
                      key={campaign.id || campaign.codigo}
                      onClick={() => enterTabletop(campaign)}
                    >
                      {campaign.nome}
                    </button>
                  ))
                ) : (
                  !tabletopError && (
                    <p>
                      Esta ficha ainda não está vinculada a uma campanha com
                      {darknessSelected ? "Darkness Tabletop" : "tabletop 3D"}. Peça ao mestre para adicioná-la.
                    </p>
                  )
                )}
              </>
            )}
          </section>
        </div>
      )}
      {resultOpen && history[0] && placeRoll(
        <div
          className={dossier ? "pd-portrait-result" : "es-roll-modal-backdrop"}
          onKeyDown={event => {
            if (dossier && !rolling && event.key === "Escape") setResultOpen(false);
          }}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !rolling)
              setResultOpen(false);
          }}
        >
          <section
            className={`${dossier ? "pd-portrait-outcome" : "es-roll-modal"} ${protocol && !dossier ? "pd-roll-dialog" : ""} ${history[0].injuryDie ? (rolling ? "pd-injury-roll is-injury-rolling" : "pd-injury-roll is-injury-revealed") : ""} ${!rolling && history[0].survival ? (history[0].margin < 0 ? `es-survival-failed ${history[0].outcome === "Falha grave" ? "es-survival-rupture" : ""}` : "es-survival-success") : ""}`}
            role={dossier ? "region" : "dialog"}
            aria-modal={dossier ? undefined : true}
            data-roll-panel={dossier ? "" : undefined}
            tabIndex={dossier ? -1 : undefined}
            aria-labelledby="es-roll-modal-title"
          >
            {protocol ? (
              <ProtocolRollResult
                portrait={dossier}
                result={history[0]}
                rolling={rolling}
                difficultyLocked={difficultyLocked}
                failures={sheet.failures}
                domainSkill={skillState(sheet, history[0]?.skillName)}
                onCompare={(value) => {
                  const next = compareOppositionTotal(history[0], value);
                  if (next.survival)
                    setSheet((previous) => ({
                      ...previous,
                      failures: Math.max(
                        0,
                        Math.min(
                          3,
                          next.survivalFailuresBefore +
                            (next.margin < 0 ? 1 : next.margin > 0 ? -1 : 0),
                        ),
                      ),
                    }));
                  setHistory((previous) => [
                    { ...next, at: Date.now() },
                    ...previous.slice(1),
                  ]);
                }}
                onDomain={() => {
                  const previousResult = history[0],
                    skill = skillState(sheet, previousResult.skillName);
                  try {
                    if (
                      previousResult.domainMode &&
                      previousResult.domainMode !== skill.domain
                    )
                      throw new Error(
                        "A modalidade de Domínio mudou depois deste teste.",
                      );
                    const nextResult = applyDomain(
                      previousResult,
                      skill.domain,
                    );
                    let nextSheet = consumeSkill(
                      sheet,
                      previousResult.skillName,
                      "domain",
                    );
                    if (previousResult.survival)
                      nextSheet = {
                        ...nextSheet,
                        failures: Math.max(
                          0,
                          Math.min(
                            3,
                            previousResult.survivalFailuresBefore +
                              (nextResult.margin < 0
                                ? 1
                                : nextResult.margin > 0
                                  ? -1
                                  : 0),
                          ),
                        ),
                      };
                    setSheet(nextSheet);
                    setHistory((previous) => [
                      { ...nextResult, at: Date.now() },
                      ...previous.slice(1),
                    ]);
                  } catch (error) {
                    setNotice(error.message);
                  }
                }}
                onClose={() => setResultOpen(false)}
              />
            ) : (
              <>
                <span className="es-eyebrow">
                  {history[0].attributeOnly
                    ? "ROLAGEM DE ATRIBUTO"
                    : "ROLAGEM DE RECURSO"}
                </span>
                <h2 id="es-roll-modal-title">
                  {<EspiralDice value={history[0].label} />}
                </h2>
                <p>
                  {history[0].attribute
                    ? `Teste de ${ATTRIBUTES[history[0].attribute].name}`
                    : history[0].attributeOnly
                      ? "Rolagem somente do atributo"
                      : "Rolagem de dano"}
                </p>
                <code>
                  {history[0].dice.length} ×{" "}
                  <DieGlyph sides={history[0].sides} />
                  {history[0].pressure.length ? (
                    <>
                      {" "}
                      + {history[0].pressure.length} × <DieGlyph sides={6} />
                    </>
                  ) : (
                    ""
                  )}
                  {history[0].extra?.length ? (
                    <>
                      {" "}
                      + {history[0].extra.length} ×{" "}
                      <DieGlyph sides={history[0].extraSides} />
                    </>
                  ) : (
                    ""
                  )}
                </code>
                <div className="es-roll-modal-dice" aria-label="Dados rolados">
                  {history[0].dice.map((die, index) => (
                    <span
                      key={`modal-die-${index}`}
                      className={rolling ? "rolling" : ""}
                    >
                      {rolling ? "?" : die}
                    </span>
                  ))}
                  {history[0].pressure.map((die, index) => (
                    <span
                      key={`modal-pressure-${index}`}
                      className={`pressure ${rolling ? "rolling" : ""}`}
                    >
                      {rolling ? "?" : die}
                    </span>
                  ))}
                  {history[0].extra?.map((die, index) => (
                    <span
                      key={`modal-extra-${index}`}
                      className={`extra ${rolling ? "rolling" : ""}`}
                    >
                      {rolling ? "?" : die}
                    </span>
                  ))}
                </div>
                {!rolling && (
                  <>
                    <span className="es-eyebrow">RESULTADO</span>
                    {history[0].type === "formula" ? (
                      <>
                        <strong>{history[0].total}</strong>
                        <h3>
                          {history[0].injuryDie
                            ? "Dado de Lesão"
                            : history[0].attributeOnly
                              ? "Maior dado"
                              : "Dano total"}
                        </h3>
                        {!history[0].attributeOnly && !history[0].injuryDie && (
                          <EspiralDamageResult damage={history[0].total} />
                        )}
                        {history[0].modifier ? (
                          <p>
                            Modificador {history[0].modifier > 0 ? "+" : ""}
                            {history[0].modifier}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <strong>
                          {history[0].successes != null
                            ? `${history[0].successes} êxito(s)`
                            : history[0].best}
                        </strong>
                        <h3>{history[0].outcome}</h3>
                        {history[0].survival && history[0].margin < 0 && (
                          <p>+1 falha de sobrevivência · {sheet.failures}/3</p>
                        )}
                        {history[0].survival && history[0].margin >= 0 && (
                          <p>
                            Uma falha de sobrevivência removida, se houver ·{" "}
                            {sheet.failures}/3
                          </p>
                        )}
                        {!difficultyLocked && (
                          <p>
                            Margem {history[0].margin > 0 ? "+" : ""}
                            {history[0].margin}
                            {history[0].mastery ? " · Domínio" : ""}
                          </p>
                        )}
                      </>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setResultOpen(false)}
                  disabled={rolling}
                >
                  Fechar
                </button>
              </>
            )}
            {!rolling && history[0].survival && history[0].margin < 0 && (
              <div className="es-survival-injury-action">
                <button type="button" onClick={rollInjuryDie}>
                  Rolar Dado de Lesão · d20
                </button>
              </div>
            )}
          </section>
        </div>
      )}
      {preparing && placeRoll(
        <OppositionRoll
          inline={dossier}
          renderAttributes={dossier && railHost ? choice =>
            createPortal(renderAttributeRail(choice), railHost) : undefined}
          key={preparing + (oppositionRequest?.impulse ? "-impulse" : "")}
          initialImpulse={oppositionRequest?.impulse}
          sheet={sheet}
          skillName={
            SKILLS.includes(oppositionRequest?.label || resourceToRoll)
              ? oppositionRequest?.label || resourceToRoll
              : undefined
          }
          attributes={sheet.attributes}
          initialAttribute={oppositionRequest?.attribute || attributeToRoll}
          label={oppositionRequest?.label || resourceToRoll}
          settings={sheet.oppositionSettings}
          onSettings={(settings) => update("oppositionSettings", settings)}
          onCancel={() => {
            setOppositionRequest(null);
            setResourceToRoll(null);
          }}
          onResolve={(result) => {
            let nextSheet = sheet;
            try {
              if (result.spendImpulse)
                nextSheet = consumeSkill(
                  nextSheet,
                  result.skillName,
                  "impulse",
                );
              if (result.spendDomain)
                nextSheet = consumeSkill(nextSheet, result.skillName, "domain");
            } catch (error) {
              setNotice(error.message);
              return;
            }
            nextSheet = {
              ...nextSheet,
              oppositionSettings: result.oppositionSettings,
              oppositionPressure: {
                ...nextSheet.oppositionPressure,
                intensity: result.pressureIntensity || 0,
              },
            };
            setSheet(nextSheet);
            const survival =
              result.label === "Propósito" &&
              result.attribute === "pulso" &&
              integrityCritical;
            if (survival)
              setSheet((previous) => ({
                ...previous,
                failures: Math.max(
                  0,
                  Math.min(
                    3,
                    (Number(previous.failures) || 0) +
                      (result.margin < 0 ? 1 : result.margin > 0 ? -1 : 0),
                  ),
                ),
              }));
            setHistory((previous) =>
              [
                {
                  ...result,
                  survival,
                  survivalFailuresBefore: Number(sheet.failures) || 0,
                  at: Date.now(),
                },
                ...previous,
              ].slice(0, 12),
            );
            setRolling(true);
            showRollResult();
            window.setTimeout(() => setRolling(false), 1250);
          }}
        />
      )}
      {protocol && injuryPanelOpen && (
        <div
          className="es-roll-modal-backdrop pd-body-panel-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setInjuryPanelOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setInjuryPanelOpen(false);
          }}
        >
          <section
            className="pd-body-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Corpo e marcas"
          >
            <button
              type="button"
              className="pd-body-panel-close"
              autoFocus
              onClick={() => setInjuryPanelOpen(false)}
            >
              Fechar ×
            </button>
            {renderInjuryContent()}
          </section>
        </div>
      )}
      {resourceToRoll && !protocol && (
        <div
          className="es-roll-modal-backdrop es-attribute-picker-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setResourceToRoll(null);
          }}
        >
          <section
            className="es-attribute-picker"
            role="dialog"
            aria-modal="true"
            aria-labelledby="es-attribute-picker-title"
          >
            {protocol && (
              <img
                className="pd-picker-emblem"
                src="/simbolo-darkness.png"
                alt=""
                aria-hidden="true"
              />
            )}
            <span className="es-eyebrow">PREPARAR ROLAGEM</span>
            <h2 id="es-attribute-picker-title">{resourceToRoll}</h2>
            <p>Escolha o Atributo que será usado neste teste.</p>
            {protocol && !difficultyLocked && !rollContext && (
              <div className="pd-test-difficulty">
                <label>
                  Dificuldade
                  <select
                    value={difficulty}
                    onChange={(event) =>
                      setDifficulty(Number(event.target.value))
                    }
                  >
                    {PROTOCOL_DIFFICULTIES.map((name, index) => (
                      <option key={name} value={index + 1}>
                        {index + 1} · {name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {protocol && !difficultyLocked && scene && rollContext && (
              <SceneDifficultySelector
                scene={scene}
                enemies={sceneEnemies}
                selected={rollContext.id}
                readOnly={difficultyLocked}
                onChange={onRollContextChange}
              />
            )}
            <div className="es-attribute-options">
              {Object.entries(ATTRIBUTES).map(([key, item]) => (
                <button
                  type="button"
                  key={key}
                  className={attributeToRoll === key ? "selected" : ""}
                  aria-pressed={attributeToRoll === key}
                  onClick={() => setAttributeToRoll(key)}
                >
                  {protocol && (
                    <div className="pd-picker-die" aria-hidden="true">
                      <EspiralDie sides={sheet.attributes[key] * 2 + 2} />
                    </div>
                  )}
                  <span>{item.name}</span>
                  <small>
                    {item.stages[sheet.attributes[key] - 1]} · d
                    {sheet.attributes[key] * 2 + 2}
                  </small>
                </button>
              ))}
            </div>
            {protocol && sheet.relationshipBonus && (
              <label className="pd-relation-bonus-note">
                <input
                  type="checkbox"
                  checked={useRelationshipBonus}
                  onChange={(event) =>
                    setUseRelationshipBonus(event.target.checked)
                  }
                />
                Este teste é relacionado a {sheet.relationshipBonus.name} · +{" "}
                <EspiralDie sides={sheet.relationshipBonus.sides} />
              </label>
            )}
            {protocol && (
              <section
                className="pd-extra-picker"
                aria-label="Dados adicionais"
              >
                <div className="pd-extra-picker-heading">
                  <span>Dados adicionais</span>
                  <small>{extraDiceCount}/3</small>
                </div>
                <div
                  className="pd-extra-types"
                  role="group"
                  aria-label="Tipo dos dados adicionais"
                >
                  {[4, 6, 8, 10, 12].map((sides) => (
                    <button
                      type="button"
                      key={sides}
                      aria-label={`Usar d${sides} adicional`}
                      aria-pressed={extraDiceSides === sides}
                      onClick={() => setExtraDiceSides(sides)}
                    >
                      <EspiralDie sides={sides} />
                    </button>
                  ))}
                </div>
                <div
                  className="pd-extra-quantity"
                  role="group"
                  aria-label="Quantidade de dados adicionais"
                >
                  {[1, 2, 3].map((count) => (
                    <button
                      type="button"
                      key={count}
                      aria-label={`${count} dado${count > 1 ? "s" : ""} ${count > 1 ? "adicionais" : "adicional"}`}
                      aria-pressed={extraDiceCount >= count}
                      onClick={() =>
                        setExtraDiceCount(
                          extraDiceCount >= count ? count - 1 : count,
                        )
                      }
                    >
                      <EspiralDie sides={extraDiceSides} />
                    </button>
                  ))}
                  <span>Até 3 · clique para adicionar ou retirar</span>
                </div>
              </section>
            )}
            <div className="es-attribute-picker-actions">
              <button type="button" onClick={() => setResourceToRoll(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="confirm"
                onClick={() => {
                  const selectedResource = resourceToRoll;
                  const selectedAttribute = attributeToRoll;
                  setResourceToRoll(null);
                  roll(selectedResource, selectedAttribute);
                }}
              >
                Rolar {ATTRIBUTES[attributeToRoll].name} + {resourceToRoll}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
