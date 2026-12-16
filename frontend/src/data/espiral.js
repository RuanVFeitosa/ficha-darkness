import { migrateTraumas } from '../utils/integrityTraumas';
import { normalizeEspiralDice } from '../utils/espiralDice';
import { migrateLegacySkills } from '../utils/oppositionSkills';
import { consolidarOfensivasAdquiridas } from './ofensivasConsolidadas';
export const ATTRIBUTES = {
  pulso: {
    name: "Pulso",
    hint: "O corpo em ação",
    stages: ["Frágil", "Regular", "Preparado", "Vigoroso", "Imponente"],
  },
  razao: {
    name: "Razão",
    hint: "A ordem do pensamento",
    stages: ["Nebulosa", "Prática", "Analítica", "Metódica", "Brilhante"],
  },
  sentido: {
    name: "Sentido",
    hint: "O mundo antes das palavras",
    stages: ["Distraído", "Atento", "Vigilante", "Aguçado", "Preciso"],
  },
  voz: {
    name: "Voz",
    hint: "Sua presença nos outros",
    stages: ["Apagada", "Contida", "Presente", "Marcante", "Dominante"],
  },
};
export const RESOURCES = [
  "Armas",
  "Pontaria",
  "Atletismo",
  "Sobrevivência",
  "Investigação",
  "Medicina",
  "Técnica",
  "Tecnologia",
  "Influência",
  "Dissimulação",
  "Subterfúgio",
  "Condução",
  "Controle Mental",
  "Propósito",
];
export const GRADES = [
  "Sem preparo",
  "Familiar",
  "Treinado",
  "Experiente",
  "Dominado",
];
export const TEMA_PADRAO_ESPIRAL = {
  primaria: "#ffffff",
  secundaria: "#101010",
  texto: "#f5f5f5",
  fundo: "#050505",
  borda: "#343434",
};
export const VERTENTE_HABILIDADES = {
  "Agressiva": {
    "nome": "Pressão ofensiva",
    "method": "Impulso e Tensão",
    "niveis": [
      "Uma vez por rodada, receba Impulso d4 em um ataque. Se já tiver Impulso, escolha uma fonte.",
      "Uma vez por rodada, receba Impulso d6 em um ataque. Se já tiver Impulso, escolha uma fonte.",
      "Uma vez por rodada, receba Impulso d8 em um ataque. Se já tiver Impulso, escolha uma fonte."
    ]
  },
  "Metódica": {
    "nome": "Método",
    "method": "Categoria",
    "niveis": [
      "Uma vez por cena, analise uma situação antes de agir. Na próxima rolagem relacionada, aumente a Capacidade em uma categoria, até d12.",
      "Uma vez por cena, analise uma situação antes de agir. Na próxima rolagem relacionada, aumente a Capacidade em duas categorias, até d12.",
      "Uma vez por cena, analise uma situação antes de agir. Na próxima rolagem relacionada, aumente a Capacidade em três categorias, até d12."
    ]
  },
  "Adaptável": {
    "nome": "Improviso",
    "method": "Domínio",
    "niveis": [
      "Uma vez por cena, em uma perícia sem reserva de Domínio, use Rerrolagem sem custo. Limite de um Domínio por teste.",
      "Uma vez por cena, em uma perícia sem reserva de Domínio, use Consistência sem custo. Limite de um Domínio por teste.",
      "Uma vez por cena, em uma perícia sem reserva de Domínio, use Maximização sem custo. Limite de um Domínio por teste."
    ]
  },
  "Vigilante": {
    "nome": "Prontidão",
    "method": "Exceções mecânicas",
    "niveis": [
      "Na primeira ameaça inesperada da cena, antes da iniciativa, use a reação para alertar um aliado.",
      "Na primeira ameaça inesperada da cena, antes da iniciativa, alerte um aliado e use a reação para se mover até cobertura próxima.",
      "Na primeira ameaça inesperada da cena, antes da iniciativa, você e um aliado alertado podem usar a reação para se mover até cobertura próxima."
    ]
  },
  "Resiliente": {
    "nome": "Ainda de pé",
    "method": "Impulso e Tensão",
    "niveis": [
      "Uma vez por cena, reduza em uma categoria a Tensão causada por Trauma ou condição debilitante em uma ação. Abaixo de d4, anule a Tensão.",
      "Uma vez por cena, reduza em duas categorias a Tensão causada por Trauma ou condição debilitante em uma ação. Abaixo de d4, anule a Tensão.",
      "Uma vez por cena, reduza em três categorias a Tensão causada por Trauma ou condição debilitante em uma ação. Abaixo de d4, anule a Tensão."
    ]
  },
  "Influente": {
    "nome": "Leitura social",
    "method": "Resultados",
    "niveis": [
      "Uma vez por cena, após descobrir uma motivação de alguém, converta um Impasse em Sucesso ao apelar a essa motivação em Influência se a Capacidade natural mostrar pelo menos 4.",
      "Uma vez por cena, após descobrir uma motivação de alguém, converta um Impasse em Sucesso ao apelar a essa motivação em Influência se a Capacidade natural mostrar pelo menos 3.",
      "Uma vez por cena, após descobrir uma motivação de alguém, converta um Impasse em Sucesso ao apelar a essa motivação em Influência se a Capacidade natural mostrar pelo menos 2."
    ]
  },
  "Obstinada": {
    "nome": "Recusa",
    "method": "Exceções mecânicas",
    "niveis": [
      "Uma vez por cena, ao usar Pressão como seu único Impulso, evite o Conflito se a Pressão superar a Capacidade natural por até 1 ponto. Mantenha os valores rolados.",
      "Uma vez por cena, ao usar Pressão como seu único Impulso, evite o Conflito se a Pressão superar a Capacidade natural por até 2 pontos. Mantenha os valores rolados.",
      "Uma vez por cena, ao usar Pressão como seu único Impulso, evite o Conflito se a Pressão superar a Capacidade natural por até 3 pontos. Mantenha os valores rolados."
    ]
  }
};
export const VERTENTES = Object.fromEntries(
  Object.entries(VERTENTE_HABILIDADES).map(([vertente, habilidade]) => [
    vertente,
    [habilidade.nome, habilidade.niveis[0]],
  ]),
);
export const integrityMax = (stage) => 25 + stage * 5;
export const freshSheet = () => ({
  version: 1,
  name: "",
  profileImage: "",
  tabletopTokenImage: "",
  occupation: "",
  player: "",
  pronoun: "",
  age: "",
  vertente: "Metódica",
  attributes: { pulso: 2, razao: 2, sentido: 2, voz: 2 },
  resources: Object.fromEntries(RESOURCES.map((r) => [r, ['Controle Mental', 'Propósito'].includes(r) ? 1 : 0])),
  temporaryResources: {},
  temaFicha: { ...TEMA_PADRAO_ESPIRAL },
  backgroundDescription: "",
  backgroundHistory: "",
  backgroundConnections: "",
  integrityTable: "creation",
  integrity: 35,
  sanity: 10,
  hope: 10,
  pressure: 0,
  failures: 0,
  purpose: "",
  notes: "",
  inventory: "",
  inventoryItems: [],
  abilities: "",
  abilityProgress: [
    { name: "", detail: "", level: 1 },
    { name: "", detail: "", level: 1 },
  ],
  injuries: [],
  weapons: [{ id: "desarmado", name: "Desarmado", damage: "1d4", ammo: "" }],
  protections: [],
  phase: "creation",
});
export function normalizarResistenciasEspiral(sheet) {
  if (!sheet) return sheet;
  const resources = { ...sheet.resources };
  let changed = false;
  for (const key of ['Controle Mental', 'Propósito']) {
    if (!(Number(resources[key]) >= 1)) { resources[key] = 1; changed = true; }
  }
  return changed ? { ...sheet, resources } : sheet;
}

export function normalizarFichaEspiral(sheet) {
  if (!sheet) return sheet;
  const defaults = freshSheet();
  const numeric = (value, fallback, min, max) => Number.isFinite(Number(value)) && value !== null && value !== ''
    ? Math.max(min, Math.min(max, Math.floor(Number(value)))) : fallback;
  const resources = { ...sheet.resources };
  for (const name of RESOURCES) resources[name] = numeric(resources[name], defaults.resources[name], defaults.resources[name], 4);
  const attributes = { ...sheet.attributes };
  for (const name of Object.keys(ATTRIBUTES)) attributes[name] = numeric(attributes[name], defaults.attributes[name], 1, 5);
  const evolution = sheet.evolution?.abilities ? { ...sheet.evolution, abilities: consolidarOfensivasAdquiridas(sheet.evolution.abilities) } : sheet.evolution;
  const normalized = { ...defaults, ...sheet, resources, attributes, ...(evolution ? { evolution } : {}) };
  if(normalized.ruleset === 'protocolo-darkness-v1') {
    const pressure = sheet.oppositionPressure || {};
    const legacySides = !pressure.migratedPavor && sheet.pavor?.active ? sheet.pavor.sides : 0;
    const intensity = pressure.intensity || legacySides;
    const colors = pressure.colors || sheet.pavor?.colors;
    normalized.oppositionPressure = {
      ...pressure,
      intensity: [4, 6, 8, 10, 12].includes(intensity) ? intensity : 0,
      migratedPavor: true,
      ...(colors ? { colors } : {}),
    };
    normalized.oppositionSkills = migrateLegacySkills(sheet.resources, sheet.oppositionSkills);
    normalized.sanityMax=numeric(sheet.sanityMax,10,0,10);
    normalized.sanity=numeric(sheet.sanity,10,0,normalized.sanityMax);
    normalized.sanity=Math.min(normalized.sanity,normalized.sanityMax);
    delete normalized.psychology;
    delete normalized.pendingHopeCost;
    return migrateTraumas(normalized);
  }
  return normalized;
}

// Atualiza também as fichas já criadas neste dispositivo, sem alterar sua progressão.
export function atualizarResistenciasEspiralSalvas(storage) {
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key?.startsWith('espiral:sheet:v1:')) continue;
    try {
      const sheet = JSON.parse(storage.getItem(key));
      if (sheet?.version !== 1 || !sheet.attributes) continue;
      const updated = normalizarFichaEspiral(sheet);
      if (JSON.stringify(updated) !== JSON.stringify(sheet)) storage.setItem(key, JSON.stringify(updated));
    } catch { /* Uma ficha inválida ou sem espaço não impede abrir as demais. */ }
  }
}

export function creationWarnings(sheet) {
  const stages = Object.values(sheet.attributes);
  const spent = stages.reduce(
    (sum, stage) => sum + [-1, 0, 1, 3, 6][stage - 1],
    0,
  );
  const resourceSpent = RESOURCES.slice(0, 12).reduce(
    (sum, r) => sum + [0, 1, 3, 6, 10][sheet.resources[r]],
    0,
  );
  return {
    spent,
    resourceSpent,
    messages: [
      spent !== 6 &&
        `Atributos: distribua exatamente 6 pontos (saldo: ${6 - spent}).`,
      stages.filter((s) => s === 1).length > 1 &&
        "Apenas um atributo pode estar em d4.",
      stages.filter((s) => s === 5).length > 1 &&
        "Apenas um atributo pode estar em ⬢12.",
      resourceSpent !== 10 &&
        `Recursos convencionais: distribua 10 pontos (saldo: ${10 - resourceSpent}).`,
      RESOURCES.some((r) => sheet.resources[r] > 3) &&
        "Grau IV é reservado à progressão.",
    ].filter(Boolean),
  };
}
export function resolveRoll(dice, pressure, sides, difficulty) {
  if (![...dice, ...pressure].length || [...dice, ...pressure].some(value => !Number.isFinite(value))) {
    throw new Error('A rolagem precisa de pelo menos um dado com valor válido.');
  }
  const best = Math.max(...dice, ...pressure);
  const margin = best - difficulty;
  const ones = pressure.filter((n) => n === 1).length;
  return {
    dice,
    pressure,
    best,
    margin,
    difficulty,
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
    stress: ["Controle", "Abalo", "Crise", "Ruptura"][Math.min(3, ones)],
    mastery:
      dice.filter((n) => n === sides).length +
        pressure.filter((n) => n === 6).length >=
      2,
  };
}

// Rolagens livres são úteis para dano, tabelas e efeitos que não usam a
// reserva padrão. O limite impede que uma fórmula acidental trave a ficha.
export function parseDiceFormula(value) {
  const formula = normalizeEspiralDice(value)
    .replace(/\s+/g, "")
    .toLowerCase();
  const match = formula.match(/^(\d*)d(4|6|8|10|12|20|100)([+-]\d+)?$/);
  if (!match) return null;
  const amount = Number(match[1] || 1);
  const sides = Number(match[2]);
  const modifier = Number(match[3] || 0);
  if (!Number.isInteger(amount) || amount < 1 || amount > 50) return null;
  return {
    amount,
    sides,
    modifier,
    formula: `${amount}d${sides}${modifier ? (modifier > 0 ? `+${modifier}` : modifier) : ""}`,
  };
}
