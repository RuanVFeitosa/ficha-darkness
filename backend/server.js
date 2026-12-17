const fichaRecriacao = require('./fichaRecriacao.cjs');
const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const { gzip } = require('node:zlib');
const { createInvestigation } = require('./investigacao');

if (require.main === module) {
  try {
    process.loadEnvFile(path.join(__dirname, '.env.local'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || "0.0.0.0";
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "data");
const BUILD_DIR = path.join(__dirname, "..", "frontend", "build");
const SERVE_FRONTEND = process.env.SERVE_FRONTEND !== "false";
const DEFAULT_FICHA_ID = "principal";
const DESTINOS_RECORD_ID = "__destinos__";
const DESTINOS_FILE = path.join(DATA_DIR, "destinos.json");
const SKILL_TREES_RECORD_ID = "__arvores_habilidades__";
const SHOP_CATALOG_RECORD_ID = "__catalogo_loja__";
const SHOP_CATALOG_FILE = path.join(DATA_DIR, "loja-catalogo.json");
const SKILL_TREES_FILE = path.join(DATA_DIR, "arvores-habilidades.json");
const SUPABASE_URL = process.env.SUPABASE_URL?.trim();
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const SUPABASE_TABLE = (process.env.SUPABASE_TABLE || "personagens").trim();
const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 5 * 60 * 1000);

const cache = {
  personagens: new Map(),
  personagensList: null,
  skillTrees: null,
};

const isCacheFresh = (entry) =>
  Boolean(entry) && Date.now() - entry.cachedAt < CACHE_TTL_MS;

const setPersonagemCache = (fichaId, personagem, updatedAt = null) => {
  cache.personagens.set(sanitizeFichaId(fichaId), {
    personagem,
    updatedAt,
    cachedAt: Date.now(),
  });
};

const clearPersonagensListCache = () => {
  cache.personagensList = null;
};

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

const getCorsHeaders = (req) => {
  const configuredOrigins = String(process.env.CORS_ORIGIN || "*")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const requestOrigin = req.headers.origin;
  const allowAnyOrigin =
    configuredOrigins.length === 0 || configuredOrigins.includes("*");
  const allowedOrigin = allowAnyOrigin
    ? "*"
    : configuredOrigins.includes(requestOrigin)
      ? requestOrigin
      : configuredOrigins[0];

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, If-None-Match, Authorization",
    "Access-Control-Expose-Headers": "ETag",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
};

const defaultCatalogoLoja = [
  {
    id: "pistola-sable",
    nome: "Pistola Sable 9mm",
    categoria: "armas",
    preco: 180,
    detalhe: "Leve, discreta e confiavel em corredores apertados.",
    entrega: "1 pente extra",
  },
  {
    id: "carabina-helena",
    nome: "Carabina Helena-7",
    categoria: "armas",
    preco: 460,
    detalhe: "Precisao estavel para media distancia.",
    entrega: "2 carregadores",
  },
  {
    id: "lamina-fosca",
    nome: "Lamina Fosca",
    categoria: "armas",
    preco: 135,
    detalhe: "Faca tatica de corte silencioso.",
    entrega: "Bainha magnetica",
  },
  {
    id: "colete-kevlar",
    nome: "Colete Kevlar II",
    categoria: "defesas",
    preco: 320,
    detalhe: "Protecao corporal sem travar movimento.",
    entrega: "+ resistencia contra perfuracao",
  },
  {
    id: "placa-ceramica",
    nome: "Placa Ceramica",
    categoria: "defesas",
    preco: 260,
    detalhe: "Reforco para impacto concentrado.",
    entrega: "Instalacao incluida",
  },
  {
    id: "mascara-filtro",
    nome: "Mascara de Filtro",
    categoria: "defesas",
    preco: 150,
    detalhe: "Filtro lacrado contra poeira, gas e fuligem ritual.",
    entrega: "2 filtros",
  },
  {
    id: "kit-trauma",
    nome: "Kit de Trauma",
    categoria: "itens",
    preco: 95,
    detalhe: "Curativos, torniquete, analgesicos e selante.",
    entrega: "3 usos",
  },
  {
    id: "municao-prata",
    nome: "Municao de Prata",
    categoria: "itens",
    preco: 120,
    detalhe: "Cartuchos preparados para alvos anormais.",
    entrega: "Caixa com 12",
  },
  {
    id: "rastreador-sinal",
    nome: "Rastreador de Sinal",
    categoria: "itens",
    preco: 210,
    detalhe: "Pulso curto para localizar aparelhos ativos.",
    entrega: "Bateria 6h",
  },
  {
    id: "rito-limiar",
    nome: "Rito Absoluto: Limiar",
    categoria: "ritos",
    preco: 520,
    detalhe: "Marca uma passagem onde o real fica fino.",
    entrega: "Custo 6 PE",
  },
  {
    id: "rito-cicatriz",
    nome: "Rito Absoluto: Cicatriz",
    categoria: "ritos",
    preco: 640,
    detalhe: "Converte dor recebida em memoria armada.",
    entrega: "Custo 8 PE",
  },
  {
    id: "rito-noite-fechada",
    nome: "Rito Absoluto: Noite Fechada",
    categoria: "ritos",
    preco: 780,
    detalhe: "Apaga rastros, luzes pequenas e certezas.",
    entrega: "Custo 10 PE",
  },
];

const crypto = require("crypto");

const computeEtag = (payload) => {
  // hash curto para reduzir tamanho do header, mas determinístico para o mesmo conteúdo
  const str = payload === undefined ? "" : JSON.stringify(payload);
  const hash = crypto.createHash("sha256").update(str).digest("hex");
  return `"${hash.slice(0, 16)}"`;
};

const sendJson = ({
  req,
  res,
  statusCode,
  payload,
  cacheControl = undefined,
  etag = undefined,
  lastModified = undefined,
}) => {
  const body = statusCode === 204 ? "" : JSON.stringify(payload);
  // Toda leitura JSON pode ser revalidada, inclusive perfis e investigação.
  // Cache privado exige consulta ao servidor antes de reutilizar os dados.
  if (req.method === 'GET' && statusCode === 200 && cacheControl !== 'no-store') {
    etag = etag || computeEtag(payload);
    cacheControl = cacheControl || 'private, no-cache';
  }
  const vary = [res.corsHeaders?.Vary, 'Accept-Encoding'].filter(Boolean).join(', ');

  // Revalidação condicional (evita Fast Origin Transfer quando conteúdo não mudou)
  if (statusCode === 200 && etag) {
    const inm = String(req.headers["if-none-match"] || "");
    if (inm.split(',').some(value => value.trim().replace(/^W\//, '') === etag || value.trim() === '*')) {
      res.writeHead(304, {
        ...(res.corsHeaders || {}),
        Vary: vary,
        ...(cacheControl ? { "Cache-Control": cacheControl } : {}),
        ...(etag ? { ETag: etag } : {}),
        ...(lastModified ? { "Last-Modified": lastModified } : {}),
        "Content-Length": 0,
      });
      return res.end();
    }
  }

  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    ...(res.corsHeaders || {}),
    Vary: vary,
    ...(cacheControl ? { "Cache-Control": cacheControl } : {}),
    ...(etag ? { ETag: etag } : {}),
    ...(lastModified ? { "Last-Modified": lastModified } : {}),
  };

  const acceptsGzip = String(req.headers['accept-encoding'] || '').split(',').some(entry => {
    const [encoding, ...parameters] = entry.trim().split(';');
    const quality = parameters.find(value => value.trim().startsWith('q='));
    return encoding === 'gzip' && (!quality || Number(quality.trim().slice(2)) > 0);
  });
  if (Buffer.byteLength(body) >= 1024 && acceptsGzip) {
    gzip(body, (error, compressed) => {
      if (res.destroyed) return;
      const result = !error && compressed.length < Buffer.byteLength(body) ? compressed : body;
      if (result !== body) headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = Buffer.byteLength(result);
      res.writeHead(statusCode, headers);
      res.end(result);
    });
  } else {
    res.writeHead(statusCode, headers);
    res.end(body);
  }
};


const sendFile = async (res, filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  const body = await fs.readFile(filePath);

  res.writeHead(200, {
    "Content-Type": contentTypes[ext] || "application/octet-stream",
    "Content-Length": body.length,
  });
  res.end(body);
};

const sanitizeFichaId = (id) => {
  const sanitized = String(id || DEFAULT_FICHA_ID)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return sanitized || DEFAULT_FICHA_ID;
};

const getDataFile = (id) => path.join(DATA_DIR, `${sanitizeFichaId(id)}.json`);

const normalizeShopItem = (item, index = 0) => {
  const nome = String(item?.nome || "").trim();
  const id = sanitizeFichaId(item?.id || nome || `item-${Date.now()}-${index}`);
  // Migra itens exclusivos criados antes da correção da categoria.
  const ehArmaExclusivaLegada = id.startsWith("armas-exclusivas-");
  // A Pistola Sable foi criada quando o catalogo ainda usava as categorias
  // "armas" e, em uma migracao intermediaria, "itens".
  const categoriaLegadaDaPistola =
    id === "pistola-sable" && ["armas", "itens"].includes(item?.categoria);
  const categoria = [
    "armas",
    "armas-fogo",
    "armas-corpo",
    "defesas",
    "itens",
    "modificacoes",
    "municoes-especiais",
    "ritos",
    "poderes",
    "armas-exclusivas",
    "maleta-campo",
  ].includes(item?.categoria)
    ? ehArmaExclusivaLegada
      ? "armas-exclusivas"
      : categoriaLegadaDaPistola
        ? "armas-fogo"
      : item.categoria
    : ehArmaExclusivaLegada
      ? "armas-exclusivas"
      : "itens";

  return {
    id,
    nome: nome || "Item sem nome",
    categoria,
    preco: Math.max(0, Number(item?.preco) || 0),
    detalhe: String(item?.detalhe || "").trim(),
    entrega: String(item?.entrega || "").trim(),
    defesaBonus: Math.max(0, Number(item?.defesaBonus) || 0),
    resistencia: String(item?.resistencia || "").trim(),
    resistenciasDano: Array.isArray(item?.resistenciasDano)
      ? item.resistenciasDano
          .map((resistencia) => ({
            tipo: String(resistencia?.tipo || "").trim().toLowerCase(),
            reducao: Math.max(0, Number(resistencia?.reducao) || 0),
          }))
          .filter((resistencia) => resistencia.tipo && resistencia.reducao > 0)
      : [],
    icone: String(item?.icone || "").trim(),
    dano: String(item?.dano || "").trim(),
    bonusDano: String(item?.bonusDano || "").trim(),
    cura: String(item?.cura || "").trim(),
    bonusTeste: String(item?.bonusTeste || "").trim(),
    efeito: String(item?.efeito || "").trim(),
    usos: String(item?.usos || "").trim(),
    tipoArma: String(item?.tipoArma || "").trim(),
    quantidade: Math.max(0, Number(item?.quantidade) || 0),
    municaoEspecial: Boolean(item?.municaoEspecial),
    subtipo: String(
      item?.subtipo ||
        (ehArmaExclusivaLegada && item?.armaStatus
          ? item.armaStatus.tipo === "Corpo a Corpo"
            ? "corpo"
            : "fogo"
          : "nenhum"),
    ).trim(),
    critico: String(item?.critico || "").trim(),
    danoCabeca: String(item?.danoCabeca || "").trim(),
    modificacoesArma: Array.isArray(item?.modificacoesArma)
      ? item.modificacoesArma
      : [],
    aprimoramentoCustomizado: item?.aprimoramentoCustomizado || null,
    armaStatus: item?.armaStatus || null,
    nivelRito: String(item?.nivelRito || "").trim(),
    subcategoria: String(item?.subcategoria || "").trim(),
    aplicavel: String(item?.aplicavel || "").trim(),
    modificacao: item?.modificacao || null,
  };
};
const personagemWriteLocks = new Map();

const revisaoPassivos = (personagem = {}) =>
  Math.max(0, Number(personagem?.sincronizacaoCampos?.habilidadesPassivas) || 0);

const protegerPassivosContraSobrescrita = (armazenado, recebido) => {
  if ((Number(armazenado?.revisaoRecriacao)||0) > (Number(recebido?.revisaoRecriacao)||0)) return armazenado;
  if (armazenado) recebido={...recebido,recriacaoPendente:armazenado.recriacaoPendente || null,historicoRecriacao:armazenado.historicoRecriacao || [],revisaoRecriacao:armazenado.revisaoRecriacao || 0};
  // Clientes anteriores à migração não podem recolocar a ficha na escala antiga.
  if (armazenado?.versaoRegras === '1.0' && recebido?.versaoRegras !== '1.0') return armazenado;
  if (recebido?.versaoRegras === '1.0') return { ...recebido, habilidadesPassivas: {}, habilidadesCombate: {} };
  if (!armazenado?.habilidadesPassivas || !recebido) return recebido;

  const revisaoArmazenada = revisaoPassivos(armazenado);
  const revisaoRecebida = revisaoPassivos(recebido);
  const passivosDiferentes =
    JSON.stringify(armazenado.habilidadesPassivas) !==
    JSON.stringify(recebido.habilidadesPassivas);

  // Revisões iguais representam clientes antigos ou cópias da mesma versão.
  // Nesse caso, uma alteração sem nova revisão nunca pode apagar o servidor.
  if (passivosDiferentes && revisaoRecebida <= revisaoArmazenada) {
    return {
      ...recebido,
      habilidadesPassivas: armazenado.habilidadesPassivas,
      sincronizacaoCampos: {
        ...(recebido.sincronizacaoCampos || {}),
        habilidadesPassivas: revisaoArmazenada,
      },
    };
  }

  return recebido;
};

const executarComBloqueioDeFicha = async (fichaId, operacao) => {
  const chave = sanitizeFichaId(fichaId);
  const anterior = personagemWriteLocks.get(chave) || Promise.resolve();
  let liberar;
  const bloqueioAtual = new Promise((resolve) => { liberar = resolve; });
  const filaAtual = anterior.catch(() => {}).then(() => bloqueioAtual);
  personagemWriteLocks.set(chave, filaAtual);

  await anterior.catch(() => {});
  try {
    return await operacao();
  } finally {
    liberar();
    if (personagemWriteLocks.get(chave) === filaAtual) {
      personagemWriteLocks.delete(chave);
    }
  }
};

const getSupabaseRestUrl = (pathAndQuery = "", table = SUPABASE_TABLE) => {
  const baseUrl = SUPABASE_URL.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
  return `${baseUrl}/rest/v1/${table}${pathAndQuery}`;
};

const requestSupabase = async (pathAndQuery, options = {}, table) => {
  const response = await fetch(getSupabaseRestUrl(pathAndQuery, table), {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Erro Supabase ${response.status}: ${details}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
};

const readJsonBody = (req, limit = 5 * 1024 * 1024) => {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }

  if (typeof req.body === "string") {
    try {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    } catch (error) {
      return Promise.reject(error);
    }
  }

  return new Promise((resolve, reject) => {
    let body = "";
    let bytes = 0;
    req.setEncoding('utf8');

    req.on("data", (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > limit) return reject(new Error("Payload muito grande"));
      body += chunk;
    });

    req.on("end", () => {
      if (bytes > limit) return;
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });

    req.on("error", reject);
  });
};

const readPersonagem = async (id) => {
  if (USE_SUPABASE) {
    const fichaId = sanitizeFichaId(id);
    const cached = cache.personagens.get(fichaId);

    if (isCacheFresh(cached)) {
      return cached.personagem;
    }

    const rows = await requestSupabase(
      `?id=eq.${encodeURIComponent(fichaId)}&select=personagem,updated_at&limit=1`,
    );
    const personagem = rows[0]?.personagem || null;

    setPersonagemCache(fichaId, personagem, rows[0]?.updated_at || null);

    return personagem;
  }

  try {
    const dataFile = getDataFile(id);
    const raw = await fs.readFile(dataFile, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
};

const writePersonagem = async (id, personagem) => {
  if (USE_SUPABASE) {
    const fichaId = sanitizeFichaId(id);
    const updatedAt = new Date().toISOString();
    const rows = await requestSupabase("?on_conflict=id", {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        id: fichaId,
        personagem,
        updated_at: updatedAt,
      }),
    });
    const saved = rows[0]?.personagem || personagem;

    setPersonagemCache(fichaId, saved, rows[0]?.updated_at || updatedAt);
    clearPersonagensListCache();

    return saved;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(getDataFile(id), `${JSON.stringify(personagem, null, 2)}\n`);
  return personagem;
};

const listPersonagens = async () => {
  if (USE_SUPABASE) {
    if (isCacheFresh(cache.personagensList)) {
      return cache.personagensList.personagens;
    }

    const rows = await requestSupabase("?select=id,personagem,updated_at&order=id.asc");
    const personagens = rows
      .filter(
        (row) =>
          !row.id.startsWith("__jogador_") && row.id !== DESTINOS_RECORD_ID && row.id !== SKILL_TREES_RECORD_ID && row.id !== SHOP_CATALOG_RECORD_ID,
      )
      .map((row) => ({
        fichaId: row.id,
        personagem: row.personagem,
        updatedAt: row.updated_at || null,
      }));

    personagens.forEach(({ fichaId, personagem, updatedAt }) => {
      setPersonagemCache(fichaId, personagem, updatedAt);
    });
    cache.personagensList = {
      personagens,
      cachedAt: Date.now(),
    };

    return personagens;
  }

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const files = await fs.readdir(DATA_DIR);
    const personagens = await Promise.all(
      files
        .filter(
          (file) =>
            file.endsWith(".json") && !file.startsWith("__jogador_") &&
            file !== "destinos.json" &&
            file !== "loja-catalogo.json" &&
            file !== "arvores-habilidades.json",
        )
        .map(async (file) => {
          const fichaId = path.basename(file, ".json");
          const filePath = path.join(DATA_DIR, file);
          const [raw, stats] = await Promise.all([
            fs.readFile(filePath, "utf8"),
            fs.stat(filePath),
          ]);

          return {
            fichaId,
            personagem: JSON.parse(raw),
            updatedAt: stats.mtime.toISOString(),
          };
        }),
    );

    return personagens.sort((a, b) => a.fichaId.localeCompare(b.fichaId));
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
};

const deletePersonagem = async (id) => {
  if (USE_SUPABASE) {
    const fichaId = sanitizeFichaId(id);
    await requestSupabase(`?id=eq.${encodeURIComponent(fichaId)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    cache.personagens.delete(fichaId);
    clearPersonagensListCache();
    return true;
  }

  try {
    await fs.unlink(getDataFile(id));
    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
};

const readDestinos = async () => {
  if (USE_SUPABASE) {
    const rows = await requestSupabase("?id=eq." + DESTINOS_RECORD_ID + "&select=personagem&limit=1");
    return rows[0]?.personagem?.destinos || [];
  }
  try { return JSON.parse(await fs.readFile(DESTINOS_FILE, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
};
const writeDestinos = async (destinos) => {
  if (!Array.isArray(destinos) || destinos.some((d) => !d || typeof d.id !== "string" || typeof d.nome !== "string" || !d.nome.trim())) throw new Error("Destinos invalidos");
  if (USE_SUPABASE) {
    await requestSupabase("?on_conflict=id", {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ id: DESTINOS_RECORD_ID, personagem: { tipo: "destinos", destinos }, updated_at: new Date().toISOString() }),
    });
  } else {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DESTINOS_FILE, JSON.stringify(destinos, null, 2));
  }
  return destinos;
};

const readShopCatalog = async () => {
  if (USE_SUPABASE) {
    const rows = await requestSupabase(
      `?id=eq.${encodeURIComponent(SHOP_CATALOG_RECORD_ID)}&select=personagem&limit=1`,
    );
    const catalogo = rows[0]?.personagem?.catalogo;

    return Array.isArray(catalogo)
      ? catalogo.map((item, index) => normalizeShopItem(item, index))
      : defaultCatalogoLoja;
  }

  try {
    const raw = await fs.readFile(SHOP_CATALOG_FILE, "utf8");
    const catalogo = JSON.parse(raw);
    return Array.isArray(catalogo)
      ? catalogo.map((item, index) => normalizeShopItem(item, index))
      : defaultCatalogoLoja;
  } catch (error) {
    if (error.code === "ENOENT") {
      return defaultCatalogoLoja;
    }

    throw error;
  }
};

const writeShopCatalog = async (catalogo) => {
  if (!Array.isArray(catalogo)) {
    throw new Error("Catalogo invalido");
  }

  const normalized = catalogo.map((item, index) => normalizeShopItem(item, index));

  if (USE_SUPABASE) {
    const updatedAt = new Date().toISOString();
    const rows = await requestSupabase("?on_conflict=id", {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        id: SHOP_CATALOG_RECORD_ID,
        personagem: { tipo: "catalogo-loja", catalogo: normalized },
        updated_at: updatedAt,
      }),
    });

    const catalogoSalvo = rows[0]?.personagem?.catalogo;
    return Array.isArray(catalogoSalvo)
      ? catalogoSalvo.map((item, index) => normalizeShopItem(item, index))
      : normalized;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(SHOP_CATALOG_FILE, `${JSON.stringify(normalized, null, 2)}\n`);
  return normalized;
};

const normalizeSkillTrees = (arvores) => {
  if (!arvores || typeof arvores !== "object" || Array.isArray(arvores)) {
    throw new Error("Arvores de habilidades invalidas");
  }

  return arvores;
};

const readSkillTrees = async () => {
  if (USE_SUPABASE) {
    if (isCacheFresh(cache.skillTrees)) {
      return cache.skillTrees.arvores;
    }

    const rows = await requestSupabase(
      `?id=eq.${encodeURIComponent(SKILL_TREES_RECORD_ID)}&select=personagem&limit=1`,
    );

    const arvores = normalizeSkillTrees(rows[0]?.personagem?.arvores || {});
    cache.skillTrees = {
      arvores,
      cachedAt: Date.now(),
    };

    return arvores;
  }

  try {
    const raw = await fs.readFile(SKILL_TREES_FILE, "utf8");
    return normalizeSkillTrees(JSON.parse(raw));
  } catch (error) {
    if (error.code === "ENOENT") {
      return {};
    }

    throw error;
  }
};

const writeSkillTrees = async (arvores) => {
  const normalized = normalizeSkillTrees(arvores);

  if (USE_SUPABASE) {
    const updatedAt = new Date().toISOString();
    const rows = await requestSupabase("?on_conflict=id", {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify({
        id: SKILL_TREES_RECORD_ID,
        personagem: { tipo: "arvores-habilidades", arvores: normalized },
        updated_at: updatedAt,
      }),
    });
    const arvoresSalvas = normalizeSkillTrees(
      rows[0]?.personagem?.arvores || normalized,
    );
    cache.skillTrees = {
      arvores: arvoresSalvas,
      cachedAt: Date.now(),
    };

    return arvoresSalvas;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(
    SKILL_TREES_FILE,
    `${JSON.stringify(normalized, null, 2)}\n`,
  );
  return normalized;
};

const createUniqueFichaId = async (nome) => {
  const baseId = sanitizeFichaId(nome);
  let fichaId = baseId;
  let counter = 2;

  while (await readPersonagem(fichaId)) {
    fichaId = `${baseId}-${counter}`;
    counter += 1;
  }

  return fichaId;
};

const investigation = createInvestigation({
  dataDir: DATA_DIR,
  masterPassword: process.env.MESTRE_PASSWORD || '13062000',
  readProfile: code => readPersonagem(`__jogador_${code}`),
  remote: USE_SUPABASE ? async (resource, options = {}) => {
    const base = SUPABASE_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '');
    const response = await fetch(`${base}/rest/v1/${resource}`, { ...options, headers: {apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', ...(options.headers || {})} });
    if (!response.ok) throw new Error('Não foi possível acessar o mural no banco. Confira a migração de murais no servidor.');
    return response.status === 204 ? null : response.json();
  } : null,
});

const handleRequest = async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  res.corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
      return sendJson({ req, res, statusCode: 204, payload: {} });

  }

  try {
    if (url.pathname === '/api/ordem/retrato' && req.method === 'POST') {
      const { fetchPortrait } = require('./cris/portrait.cjs');
      const body = await readJsonBody(req);
      try {
        const portrait = await fetchPortrait(body?.src);
        return sendJson({ req, res, statusCode: 200, payload: { portrait }, cacheControl: 'no-store' });
      } catch {
        return sendJson({ req, res, statusCode: 422, payload: { error: 'Retrato indisponível.' }, cacheControl: 'no-store' });
      }
    }
    if (url.pathname.startsWith('/api/ordem/cris/') && req.method === 'POST') {
      const { importCris } = require('./cris/index.cjs');
      const result = await importCris(url.pathname.slice('/api/ordem/cris/'.length));
      return sendJson({ req, res, ...result, cacheControl: 'no-store' });
    }
    if (
      (url.pathname === "/api" || url.pathname === "/api/health") &&
      req.method === "GET"
    ) {
        return sendJson({
          req,
          res,
          statusCode: 200,
          payload: {
            ok: true,
            storage: USE_SUPABASE ? "supabase" : "json",
            supabaseConfigured: USE_SUPABASE,
            table: USE_SUPABASE ? SUPABASE_TABLE : null,
          },
        });

    }

    if (url.pathname === '/api/lobby' && req.method === 'POST') {
      return await handleLobby(req, (statusCode, payload) => sendJson({
        req, res, statusCode, payload, cacheControl: 'no-store',
      }));
    }
    if (masterAccountRoutes.has(url.pathname)) {
      return await handleMasterAccounts(req, url, (statusCode, payload) => sendJson({
        req, res, statusCode, payload, cacheControl: 'no-store',
      }));
    }
    if (url.pathname === "/api/destinos" && req.method === "GET") {
      return sendJson({ req, res, statusCode: 200, payload: { destinos: await readDestinos() } });
    }
    if (url.pathname === "/api/destinos" && req.method === "PUT") {
      const body = await readJsonBody(req);
      return sendJson({ req, res, statusCode: 200, payload: { destinos: await writeDestinos(body.destinos) } });
    }
    if (url.pathname === "/api/loja/catalogo" && req.method === "GET") {
      const catalogo = await readShopCatalog();
      const etag = computeEtag({ catalogo });
      return sendJson({
        req,
        res,
        statusCode: 200,
        payload: { catalogo },
        cacheControl: "public, s-maxage=60, stale-while-revalidate=300",
        etag,
      });

    }

    if (url.pathname === "/api/loja/catalogo" && req.method === "PUT") {
      const body = await readJsonBody(req);
      const catalogo = await writeShopCatalog(body.catalogo);
      return sendJson({ req, res, statusCode: 200, payload: { catalogo } });
    }


    if (url.pathname === "/api/arvores-habilidades" && req.method === "GET") {
      const arvores = await readSkillTrees();
      const etag = computeEtag({ arvores });
      return sendJson({
        req,
        res,
        statusCode: 200,
        payload: { arvores },
        cacheControl: "public, s-maxage=60, stale-while-revalidate=300",
        etag,
      });

    }

    if (url.pathname === "/api/arvores-habilidades" && req.method === "PUT") {
      const body = await readJsonBody(req);
      const arvores = await writeSkillTrees(body.arvores);
      return sendJson({ req, res, statusCode: 200, payload: { arvores } });
    }


    const muralMatch = url.pathname.match(/^\/api\/investigacao\/(pessoal|campanha)\/([a-zA-Z0-9_-]{1,100})$/);
    if (muralMatch && req.method === 'POST') {
      try {
        const board = await investigation(muralMatch[1], muralMatch[2], await readJsonBody(req));
        return sendJson({req,res,statusCode:200,payload:{board},cacheControl:'no-store'});
      } catch(error) {
        return sendJson({req,res,statusCode:error.status || 500,payload:{error:error.status ? error.message : 'Não foi possível salvar ou carregar o mural. Confira a conexão e a configuração do servidor.'},cacheControl:'no-store'});
      }
    }
    const jogadorMatch = url.pathname.match(/^\/api\/jogadores\/(\d{4,8})$/);
    if (jogadorMatch && ["GET", "PUT"].includes(req.method)) {
      const recordId = `__jogador_${jogadorMatch[1]}`;
      if (req.method === "GET") {
        return sendJson({ req, res, statusCode: 200, payload: { jogador: await readPersonagem(recordId) }, cacheControl: "no-store" });
      }
      const body = await readJsonBody(req);
      const jogador = body.jogador;
      const campanhas = jogador?.campanhas;
      if (campanhas !== undefined && (!Array.isArray(campanhas) || campanhas.length > 6
        || campanhas.some(codigo => typeof codigo !== 'string' || !/^[A-Z0-9_-]{1,24}$/.test(codigo))
        || new Set(campanhas).size !== campanhas.length)) {
        return sendJson({ req, res, statusCode: 400, payload: { error: 'O perfil permite até 6 códigos de campanha distintos.' } });
      }
      if (jogador?.templatesPersonagem !== undefined && (!Array.isArray(jogador.templatesPersonagem) || jogador.templatesPersonagem.length > 20 || jogador.templatesPersonagem.some(t => !t || typeof t.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(t.id) || typeof t.nome !== 'string' || !t.nome.trim() || t.nome.length > 60 || !['darkness','espiral'].includes(t.sistema) || !t.dados || typeof t.dados !== 'object' || Array.isArray(t.dados) || JSON.stringify(t.dados).length > 1000000 || (t.sistema === 'espiral' ? !t.dados.attributes || typeof t.dados.name !== 'string' : !t.dados.atributos || typeof t.dados.nome !== 'string')) || new Set(jogador.templatesPersonagem.map(t => t.id)).size !== jogador.templatesPersonagem.length)) {
        return sendJson({ req, res, statusCode: 400, payload: { error: 'Biblioteca de personagens inválida.' } });
      }
      const camposPaleta = ['primaria','secundaria','texto','fundo','borda','halo','simbolo'];
      const paletaPersonalizadaValida = p => p && typeof p.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(p.id) && typeof p.nome === 'string' && p.nome.trim().length > 0 && p.nome.length <= 60 && p.cores && camposPaleta.slice(0,5).every(c => /^#[0-9a-f]{6}$/i.test(p.cores[c] || '')) && camposPaleta.slice(5).every(c => p.cores[c] === undefined || /^#[0-9a-f]{6}$/i.test(p.cores[c]));
      if (jogador?.paletasPersonalizadas !== undefined && (!Array.isArray(jogador.paletasPersonalizadas) || jogador.paletasPersonalizadas.length > 30 || !jogador.paletasPersonalizadas.every(paletaPersonalizadaValida) || new Set(jogador.paletasPersonalizadas.map(p => p.id)).size !== jogador.paletasPersonalizadas.length)) {
        return sendJson({ req, res, statusCode: 400, payload: { error: 'Biblioteca de paletas inválida.' } });
      }
      if(Array.isArray(jogador?.personagens) && jogador.personagens.length>10)return sendJson({req,res,statusCode:400,payload:{error:'O perfil permite no máximo 10 personagens.'}});
      if (!jogador || (jogador.fotoPerfil !== undefined && (typeof jogador.fotoPerfil !== "string" || jogador.fotoPerfil.length > 600000 || (jogador.fotoPerfil !== "" && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(jogador.fotoPerfil)))) || (jogador.perfilConfigurado !== undefined && typeof jogador.perfilConfigurado !== "boolean") || (jogador.paletaPagina !== undefined && (!jogador.paletaPagina || !["primaria","secundaria","texto","fundo","borda"].every(campo=>/^#[0-9a-f]{6}$/i.test(jogador.paletaPagina[campo] || "")) || ["halo","simbolo"].some(campo=>jogador.paletaPagina[campo] !== undefined && !/^#[0-9a-f]{6}$/i.test(jogador.paletaPagina[campo])))) || (jogador.pronome !== undefined && !["Ele", "Ela", "Elu"].includes(jogador.pronome)) || typeof jogador.nome !== "string" || jogador.nome.length > 80 || !["claro", "escuro"].includes(jogador.tema) || !Array.isArray(jogador.personagens) || !Array.isArray(jogador.builds) || jogador.personagens.length > 10 || jogador.builds.length > 100 || jogador.personagens.some(p => !p || !["darkness", "espiral"].includes(p.sistema) || typeof p.id !== "string" || !/^[a-z0-9_-]{1,100}$/.test(p.id) || p.id.startsWith("__")) || jogador.builds.some(b => !b || typeof b.id !== "string" || typeof b.nome !== "string" || b.nome.length > 100 || !Array.isArray(b.habilidades) || b.habilidades.length > 1000 || b.habilidades.some(h => typeof h !== "string") || typeof b.notas !== "string" || b.notas.length > 10000)) {
        return sendJson({ req, res, statusCode: 400, payload: { error: "Perfil de jogador inválido." } });
      }
      const saved = await writePersonagem(recordId, { nome: jogador.nome, ...(jogador.fotoPerfil !== undefined ? { fotoPerfil: jogador.fotoPerfil } : {}), ...(jogador.perfilConfigurado !== undefined ? { perfilConfigurado: jogador.perfilConfigurado } : {}), ...(jogador.pronome ? { pronome: jogador.pronome } : {}), ...(jogador.paletaPagina ? { paletaPagina: Object.fromEntries(["primaria","secundaria","texto","fundo","borda","halo","simbolo"].filter(campo=>jogador.paletaPagina[campo] !== undefined).map(campo=>[campo,jogador.paletaPagina[campo]])) } : {}), ...(jogador.paletasPersonalizadas !== undefined ? { paletasPersonalizadas: jogador.paletasPersonalizadas.map(p => ({ id: p.id, nome: p.nome.trim(), cores: Object.fromEntries(camposPaleta.filter(c => p.cores[c] !== undefined).map(c => [c,p.cores[c]])) })) } : {}), ...(jogador.templatesPersonagem !== undefined ? { templatesPersonagem: jogador.templatesPersonagem.map(t => ({ id:t.id, nome:t.nome.trim(), sistema:t.sistema, dados:t.dados })) } : {}), ...(campanhas !== undefined ? { campanhas } : {}), tema: jogador.tema, personagens: jogador.personagens, builds: jogador.builds, codigo: jogadorMatch[1], tipo: "perfil-jogador" });
      return sendJson({ req, res, statusCode: 200, payload: { jogador: saved } });
    }

    if (url.pathname === "/api/personagens" && req.method === "GET") {
      const personagens = await listPersonagens();
      const cacheControl = "public, s-maxage=30, stale-while-revalidate=120";
      const etag = computeEtag({ personagens });
      return sendJson({
        req,
        res,
        statusCode: 200,
        payload: { personagens },
        cacheControl,
        etag,
      });

    }

    if (url.pathname === "/api/personagens" && req.method === "POST") {
      const personagem = await readJsonBody(req);

      if (
        !personagem ||
        typeof personagem !== "object" ||
        Array.isArray(personagem) ||
        !String(personagem.nome || "").trim()
      ) {
      return sendJson({ req, res, statusCode: 400, payload: { error: "Nome do personagem e obrigatorio" } });

      }

      const fichaId = await createUniqueFichaId(personagem.nome);
      const saved = await writePersonagem(fichaId, personagem);
      return sendJson({ req, res, statusCode: 201, payload: { fichaId, personagem: saved } });

    }

    const recreationMatch=url.pathname.match(/^\/api\/personagens\/([a-zA-Z0-9_-]+)\/recriacao$/);
    if(recreationMatch && req.method==='POST') {
      const body=await readJsonBody(req);
      if(body.acao && body.senhaMestre !== (process.env.MESTRE_PASSWORD || '13062000')) return sendJson({req,res,statusCode:403,payload:{error:'Apenas o mestre pode analisar a solicitação.'}});
      const id=sanitizeFichaId(recreationMatch[1]);
      if(id.startsWith('__'))return sendJson({req,res,statusCode:400,payload:{error:'Ficha inválida.'}});
      try {
        const personagem=await executarComBloqueioDeFicha(id,async()=>{
          const current=await readPersonagem(id);
          const next=body.acao ? fichaRecriacao.decide(current,body) : fichaRecriacao.propose(current,body);
          return writePersonagem(id,next);
        });
        return sendJson({req,res,statusCode:200,payload:{personagem}});
      } catch(error){return sendJson({req,res,statusCode:error.status || 500,payload:{error:error.message}});}
    }
    const legacyPersonagemRoute = url.pathname === "/api/personagem";
    const personagemMatch = url.pathname.match(/^\/api\/personagens\/([^/]+)$/);
    const fichaId = personagemMatch
      ? sanitizeFichaId(decodeURIComponent(personagemMatch[1]))
      : DEFAULT_FICHA_ID;

    if (personagemMatch && fichaId.startsWith("__jogador_")) {
      return sendJson({ req, res, statusCode: 404, payload: { error: "Personagem não encontrado." } });
    }

    if ((legacyPersonagemRoute || personagemMatch) && req.method === "GET") {
      const personagem = await readPersonagem(fichaId);
      // Uma ficha é atualizada em tempo real durante a sessão. Nunca devolva
      // uma cópia em cache que possa sobrescrever recursos recém-alterados.
      const cacheControl = "no-store";
      const etag = computeEtag({ fichaId, personagem });
      return sendJson({
        req,
        res,
        statusCode: 200,
        payload: { fichaId, personagem },
        cacheControl,
        etag,
      });

    }

    if (
      (legacyPersonagemRoute || personagemMatch) &&
      (req.method === "POST" || req.method === "PUT")
    ) {
      const personagem = await readJsonBody(req);

      if (
        !personagem ||
        typeof personagem !== "object" ||
        Array.isArray(personagem)
      ) {
        return sendJson({ req, res, statusCode: 400, payload: { error: "Personagem invalido" } });

      }

      if (personagemMatch && !String(personagem.nome || "").trim()) {
        return sendJson({
          req,
          res,
          statusCode: 400,
          payload: {
            error: "Nao e permitido sobrescrever uma ficha com personagem vazio",
          },
        });

      }

      const saved = await executarComBloqueioDeFicha(fichaId, async () => {
        const armazenado = await readPersonagem(fichaId);
        const personagemProtegido = protegerPassivosContraSobrescrita(
          armazenado,
          personagem,
        );
        return writePersonagem(fichaId, personagemProtegido);
      });
      return sendJson({ req, res, statusCode: 200, payload: { fichaId, personagem: saved } });

    }

    if (personagemMatch && req.method === "DELETE") {
      const deleted = await deletePersonagem(fichaId);
      return sendJson({
        req,
        res,
        statusCode: deleted ? 200 : 404,
        payload: {
          fichaId,
          deleted,
          ...(deleted ? {} : { error: "Ficha nao encontrada" }),
        },
      });

    }

    if (!url.pathname.startsWith("/api/") && req.method === "GET") {
      if (!SERVE_FRONTEND) {
        if (url.pathname !== "/") {
          return sendJson({ req, res, statusCode: 404, payload: { error: "Rota nao encontrada" } });
        }

        return sendJson({
          req,
          res,
          statusCode: 200,
          payload: {
            ok: true,
            service: "ficha-darkness-backend",
            health: "/api/health",
          },
        });

      }

      const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
      const filePath = path.normalize(path.join(BUILD_DIR, requestedPath));
      const isInsideBuild = filePath.startsWith(BUILD_DIR);

      try {
        if (isInsideBuild) {
          return await sendFile(res, filePath);
        }
      } catch (error) {
        if (error.code !== "ENOENT") {
          throw error;
        }
      }

      return await sendFile(res, path.join(BUILD_DIR, "index.html"));
    }

    return sendJson({ req, res, statusCode: 404, payload: { error: "Rota nao encontrada" } });

  } catch (error) {
    console.error(error);
    return sendJson({
      req,
      res,
      statusCode: 500,
      payload: {
        error: "Erro interno do servidor",
        details: error.message,
      },
    });

  }
};

const { createMasterAccounts, routes: masterAccountRoutes } = require('./masterAccounts');
const { createMasterStore } = require('./masterStore');
const { createCreatureHandler } = require('./ordemCreatures');
const masterSecret = process.env.DARKNESS_MASTER_SECRET?.trim() || SUPABASE_SERVICE_ROLE_KEY;
const handleLobby = require('./campaignLobby').createLobby(readJsonBody, USE_SUPABASE ? requestSupabase : null);
const handleMasterAccounts = createMasterAccounts({
  handleLobby,
  ownerCode: process.env.DARKNESS_OWNER_CODE?.trim(),
  signingSecret: masterSecret,
  codeSecret: masterSecret,
  readBody: readJsonBody,
  handleCreatures: createCreatureHandler(DATA_DIR, USE_SUPABASE
    ? (query, options) => requestSupabase(query, options, 'ordem_criaturas_mestre')
    : null),
  createCampaign3D: USE_SUPABASE ? async payload => {
    const [campanha] = await requestSupabase('', {
      method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload),
    }, 'campanhas');
    return campanha;
  } : null,
  store: createMasterStore(DATA_DIR, USE_SUPABASE
    ? (query, options) => requestSupabase(query, options, 'darkness_mestres')
    : null),
  listPlayers: async (offset, limit) => {
    if (!USE_SUPABASE) {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const files = (await fs.readdir(DATA_DIR)).filter(file => /^__jogador_\d{4,8}\.json$/.test(file)).sort();
      return Promise.all(files.slice(offset, offset + limit).map(async (file, index) => {
        const jogador = JSON.parse(await fs.readFile(path.join(DATA_DIR, file), 'utf8'));
        return { id: offset + index, nome: jogador.nome || 'Jogador', papel: 'jogador' };
      }));
    }
    const query = new URLSearchParams({
      select: 'nome:personagem->>nome,updated_at',
      'personagem->>tipo': 'eq.perfil-jogador',
      order: 'id.asc',
      offset: String(offset),
      limit: String(limit),
    });
    const rows = await requestSupabase(`?${query}`);
    return rows.map((row, index) => ({
      id: offset + index,
      nome: row.nome || 'Jogador',
      papel: 'jogador',
      atualizadoEm: row.updated_at,
    }));
  },
});

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(
        `A porta ${PORT} ja esta em uso. Feche o outro backend ou use PORT=4001 npm run backend.`,
      );
      process.exit(1);
    }

    console.error("Nao foi possivel iniciar o backend:", error);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`Backend da ficha rodando em http://${HOST}:${PORT}`);
    console.log(`Armazenamento: ${USE_SUPABASE ? "Supabase" : "JSON local"}`);
    console.log("Deixe este terminal aberto enquanto estiver usando o site.");
  });
}

module.exports = {
  handleRequest,
};


