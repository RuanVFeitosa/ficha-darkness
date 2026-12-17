import { normalizarMidiasCena } from '../tabletop/core/legacyScene';
import { portableEncounter } from './encounterImages';
import { readLocalCampaign, writeLocalCampaign, removeLocalCampaign, listenLocalCampaign } from './localCampaignStorage';
import { mediaStorage, externalizarImagens, r2Configurado } from "./mediaStorage";
import { supabase, supabaseConfigurado, supabaseObrigatorioAusente } from "./supabase";
import { tipoAudioUpload } from "../utils/audioUpload";
import {readLocalTokenStates,writeLocalTokenState,listenLocalTokens} from './localTokenSync';
import {mergeDoorStates} from '../utils/tabletopTokenState';

import { normalizeMechanics } from '../utils/specialMechanics';
import {specialSceneMime} from '../utils/specialSceneMedia';
import {mapCutsceneSources,persistCutsceneSources} from '../utils/cutscene';
import { campaignSystems, sheetSystem } from '../utils/campaignSystem';
import { criarMesa2DRemota, criarMesa3DRemota, sessaoMestre } from './masterAccounts';

const colunaAusente = (error, column) => Boolean(error &&
  ["42703", "PGRST204"].includes(error.code) &&
  (String(error.message || "") + " " + String(error.details || "")).includes(column));

const CENAS_DEMO_PADRAO = [
  { id: "sala-marcos", nome: "A sala de Marcos", descricao: "A chuva bate contra os vidros. Algo se move no corredor.", imagemUrl: "/SalaMarcos.webp", mapaUrl: "/SalaMarcos.webp", larguraGrade: 12, alturaGrade: 8, ordem: 0 },
  { id: "o-absoluto", nome: "O Absoluto", descricao: "O silencio termina quando a presenca se revela.", imagemUrl: "/OAbsoluto.webp", mapaUrl: "/OAbsoluto.webp", larguraGrade: 14, alturaGrade: 9, ordem: 1 },
  { id: "loja-helena", nome: "Loja de Helena", descricao: "Prateleiras antigas escondem artefatos de procedencia duvidosa.", imagemUrl: "/loja-helena.webp", mapaUrl: "/loja-helena.webp", larguraGrade: 12, alturaGrade: 8, ordem: 2 },
];
const DEMO_STORAGE_KEY = "darkness_mesa_demo";
const DEMO_CAMPAIGNS_KEY = "darkness_campanhas_demo";
const MEMBROS_DEMO = [
  { id: "demo-m1", ficha_id: "marcos", nome: "Marcos", papel: "jogador" },
  { id: "demo-m2", ficha_id: "helena", nome: "Helena", papel: "jogador" },
];
const TOKENS_DEMO = [
  { id: "demo-t1", ficha_id: "marcos", nome: "Marcos", x: 34, y: 58 },
  { id: "demo-t2", ficha_id: "helena", nome: "Helena", x: 46, y: 46 },
];
const chaveDemo = (campanhaId = "demo") => campanhaId === "demo" ? DEMO_STORAGE_KEY : `${DEMO_STORAGE_KEY}:${campanhaId}`;
const carregarDemo = async (campanhaId = "demo") => {
  try {
    const salvo = await readLocalCampaign(chaveDemo(campanhaId));
    if (salvo && Array.isArray(salvo.cenas)) return salvo;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  if (campanhaId === "demo") {
    return { cenas: CENAS_DEMO_PADRAO, cenaAtivaId: CENAS_DEMO_PADRAO[0].id, modo: "cena", combateAtivo: false, investigacaoAtiva: false, iniciativas: {}, documentosInvestigacao: [], membros: MEMBROS_DEMO, tokens: TOKENS_DEMO };
  }
  return { cenas: [], cenaAtivaId: null, modo: "cena", combateAtivo: false, investigacaoAtiva: false, iniciativas: {}, documentosInvestigacao: [], membros: [], tokens: [], mapas3D: [] };
};
const salvarDemo = async (estado, campanhaId = "demo") => {
  await writeLocalCampaign(chaveDemo(campanhaId), estado);
  window.dispatchEvent(new CustomEvent("darkness:campanha-demo", { detail: { campanhaId, estado } }));
};

const CAMPANHA_DEMO = {
  id: "demo",
  codigo: "DARK26",
  nome: "Ecos na Escuridao",
  modo: "cena",
  rolagens: [
    { id: "demo-r1", autor_nome: "Marcos", expressao: "2d10 + Razao", resultado: 14 },
    { id: "demo-r2", autor_nome: "Helena", expressao: "1d20", resultado: 17 },
  ],
};

const listarCampanhasDemo = () => {
  try {
    const campanhas = JSON.parse(localStorage.getItem(DEMO_CAMPAIGNS_KEY));
    if (Array.isArray(campanhas)) return campanhas;
  } catch {}
  const iniciais = [{ id: "demo", codigo: "DARK26", nome: CAMPANHA_DEMO.nome, modo: "cena", tabletop_tipo: "2d", criado_em: new Date().toISOString() }];
  localStorage.setItem(DEMO_CAMPAIGNS_KEY, JSON.stringify(iniciais));
  return iniciais;
};
const salvarCampanhasDemo = (campanhas) => localStorage.setItem(DEMO_CAMPAIGNS_KEY, JSON.stringify(campanhas));

const IMAGENS_DB = "darkness-tabletop-arquivos";
const IMAGENS_STORE = "imagens";
const urlsImagensLocais = new Map();
const abrirBancoImagens = () => new Promise((resolve, reject) => {
  const requisicao = indexedDB.open(IMAGENS_DB, 1);
  requisicao.onupgradeneeded = () => requisicao.result.createObjectStore(IMAGENS_STORE);
  requisicao.onsuccess = () => resolve(requisicao.result);
  requisicao.onerror = () => reject(requisicao.error);
});
const guardarImagemLocal = async (arquivo, chave) => {
  const banco = await abrirBancoImagens();
  await new Promise((resolve, reject) => {
    const transacao = banco.transaction(IMAGENS_STORE, "readwrite");
    transacao.objectStore(IMAGENS_STORE).put(arquivo, chave);
    transacao.oncomplete = resolve;
    transacao.onerror = () => reject(transacao.error);
  });
  banco.close();
  return `local-image://${chave}`;
};
const resolverImagemLocal = async (url) => {
  if (!String(url || "").startsWith("local-image://") || typeof indexedDB === "undefined") return url;
  const chave = url.slice("local-image://".length);
  if (urlsImagensLocais.has(chave)) return urlsImagensLocais.get(chave);
  const banco = await abrirBancoImagens();
  const arquivo = await new Promise((resolve, reject) => {
    const requisicao = banco.transaction(IMAGENS_STORE, "readonly").objectStore(IMAGENS_STORE).get(chave);
    requisicao.onsuccess = () => resolve(requisicao.result);
    requisicao.onerror = () => reject(requisicao.error);
  });
  banco.close();
  if (!arquivo) return "";
  const resolvida = URL.createObjectURL(arquivo);
  urlsImagensLocais.set(chave, resolvida);
  return resolvida;
};
const resolverMapas3DLocais = async (mapas = []) => Promise.all((mapas || []).map(async (mapa) => ({
  ...mapa,
  assets: await Promise.all((mapa.assets || []).map(async (item) => {
    if (!item.asset) return item;
    const fileUrlPersistida = item.asset.fileUrlPersistida || item.asset.fileUrl;
    const dependenciesPersistidas = item.asset.dependenciesPersistidas || item.asset.dependencies || {};
    const dependencies = Object.fromEntries(await Promise.all(Object.entries(dependenciesPersistidas)
      .map(async ([nome, url]) => [nome, await resolverImagemLocal(url)])));
    return {
      ...item,
      asset: {
        ...item.asset,
        fileUrlPersistida,
        fileUrl: await resolverImagemLocal(fileUrlPersistida),
        dependenciesPersistidas,
        dependencies,
      },
    };
  })),
})));

const resolverMidiasLocais = async (cena) => {
  const normalizada = normalizarMidiasCena(cena);
  const [imagensCena, mapasBatalha, midiaEspecialUrl, audioEspecialUrl] = await Promise.all([
    Promise.all(normalizada.imagensCena.map(async (midia) => ({ ...midia, urlPersistida: midia.url, url: await resolverImagemLocal(midia.url) }))),
    Promise.all(normalizada.mapasBatalha.map(async (midia) => ({ ...midia, urlPersistida: midia.url, url: await resolverImagemLocal(midia.url) }))),
    resolverImagemLocal(normalizada.cenaEspecial?.midiaUrl),
    resolverImagemLocal(normalizada.cenaEspecial?.audioUrl),
  ]);
  return { ...normalizada, imagensCena, mapasBatalha, cenaEspecial: normalizada.cenaEspecial ? { ...normalizada.cenaEspecial, cutscene:await mapCutsceneSources(normalizada.cenaEspecial.cutscene,resolverImagemLocal), midiaUrlPersistida: normalizada.cenaEspecial.midiaUrl, audioUrlPersistida: normalizada.cenaEspecial.audioUrl, midiaUrl: midiaEspecialUrl, audioUrl: audioEspecialUrl } : null };
};
const urlPersistivel = (urlAtual, urlPersistida) =>
  String(urlAtual || "").startsWith("blob:") ? (urlPersistida || urlAtual) : urlAtual;

export const chavePosicaoMapa = (cenaId, midiaId = null) => `${cenaId || "sem-cena"}:${midiaId || "mapa-principal"}`;
const chaveEstadoTokenMapa = (mapaChave = "mapa-principal") => `__estado:${mapaChave}`;
const CHAVE_ESTADO_GLOBAL_TOKEN = chaveEstadoTokenMapa("global");
const consolidarTokens = (tokens = []) => {
  const unicos = new Map();
  tokens.forEach((token) => {
    const chave = token.ficha_id
      ? `${token.campanha_id || "campanha"}:${token.ficha_id}`
      : token.id;
    const existente = unicos.get(chave);
    const dataExistente = Date.parse(existente?.atualizado_em || "") || 0;
    const dataToken = Date.parse(token?.atualizado_em || "") || 0;
    if (!existente || dataToken >= dataExistente) unicos.set(chave, token);
  });
  return [...unicos.values()];
};
const aplicarPosicaoDoMapa = (tokens, campanha) => {
  const chave = chavePosicaoMapa(campanha.cena_ativa_id, campanha.midia_ativa_id);
  const chaveEstado = chaveEstadoTokenMapa(chave);
  return consolidarTokens(tokens).map((token) => ({
    ...token,
    ...(token.posicoes?.[chave] || {}),
    ...(token.posicoes?.[chaveEstado] || {}),
    ...(token.posicoes?.[CHAVE_ESTADO_GLOBAL_TOKEN] || {}),
  }));
};

const normalizarCampanha = (campanha, cenas = [], membros = [], tokens = [], rolagens = [], inimigos = [], iniciativas = [], documentosInvestigacao = []) => ({
  ...campanha,
  cenaAtiva: (cenas.map(normalizarMidiasCena).find((cena) => cena.id === campanha.cena_ativa_id) || cenas.map(normalizarMidiasCena)[0] || null),
  midiaAtivaId: campanha.midia_ativa_id || null,
  modo: campanha.modo || "cena",
  combateAtivo: Boolean(campanha.combate_ativo),
  turnoCombate: campanha.turno_combate || null,
  investigacaoAtiva: Boolean(campanha.investigacao_ativa),
  iniciativas: Object.fromEntries((iniciativas || []).map((item) => [item.ficha_id, Number(item.valor) || 0])),
  documentosInvestigacao: (documentosInvestigacao || []).map((item) => ({
    ...item,
    categoria: item.categoria || "evidencia",
    mimeType: item.mime_type || item.mimeType || "",
    arquivoNome: item.arquivo_nome || item.arquivoNome || "",
    storagePath: item.storage_path || item.storagePath || "",
    criadoEm: item.criado_em || item.criadoEm || null,
    revelada: item.revelada ?? true,
    visualizarTodos:
      item.visualizar_todos ?? item.visualizarTodos ?? true,
    jogadoresVisiveis: Array.isArray(item.jogadores_visiveis)
      ? item.jogadores_visiveis.map(String)
      : Array.isArray(item.jogadoresVisiveis)
        ? item.jogadoresVisiveis.map(String)
        : [],
  })),
  cenas: cenas.map(normalizarMidiasCena),
  membros,
  tokens: aplicarPosicaoDoMapa(tokens, campanha),
  rolagens,
  inimigos: inimigos.map((item) => ({ ...(item.dados || {}), ...item })),
  musicas: Array.isArray(campanha.musicas) ? campanha.musicas : [],
  musicaEstado: campanha.musica_estado || null,
  soundpad: Array.isArray(campanha.soundpad) ? campanha.soundpad : [],
  soundpadEstado: campanha.soundpad_estado || { ativos: {} },
  mapas3D: Array.isArray(campanha.mapas_3d) ? campanha.mapas_3d : [],
  clima3D: campanha.clima_3d || null,
  mecanicasEspeciais: normalizeMechanics(campanha.mecanicas_especiais),
});

// A reconciliação precisa do mapa ativo no mesmo instante que os tokens.
// A FK de tokens_mapa para campanhas permite obter ambos em uma leitura.
export async function buscarTokensPorCodigo(codigo) {
  const code = String(codigo || "").trim().toUpperCase();
  if (!supabaseConfigurado) {
    const campanha = listarCampanhasDemo().find(item => item.codigo === code);
    if (!campanha) return null;
    const demo = await carregarDemo(campanha.id);
    return tokensDaDemo(campanha.id, demo);
  }
  const { data, error } = await supabase.from("campanhas")
    .select("cena_ativa_id,midia_ativa_id,tokens_mapa(*)")
    .eq("codigo", code)
    .maybeSingle();
  if (error) {
    // Bancos legados sem a coluna de mídia ou sem a relação no cache do PostgREST.
    if (error.code === "PGRST200" || colunaAusente(error, "midia_ativa_id")) {
      return (await buscarCampanhaPorCodigo(code))?.tokens ?? null;
    }
    throw error;
  }
  return data ? aplicarPosicaoDoMapa(data.tokens_mapa, data) : null;
}

async function tokensDaDemo(id, demo) {
  const tokens = await readLocalTokenStates(id, demo.tokens || TOKENS_DEMO);
  return aplicarPosicaoDoMapa(tokens, { cena_ativa_id: demo.cenaAtivaId, midia_ativa_id: demo.midiaAtivaId });
}

export const buscarCampanhaPorCodigo = async (codigo) => {
  const codigoNormalizado = String(codigo || "").trim().toUpperCase();

  if (!supabaseConfigurado) {
    const campanha = listarCampanhasDemo().find((item) => item.codigo === codigoNormalizado);
    if (!campanha) return null;
    const demo = await carregarDemo(campanha.id);
    const cenas = await Promise.all(demo.cenas.map(resolverMidiasLocais));
    const tokens = await tokensDaDemo(campanha.id, demo);
    const documentosInvestigacao = await Promise.all((demo.documentosInvestigacao || []).map(async (documento) => ({
      ...documento,
      urlPersistida: documento.urlPersistida || documento.url,
      url: await resolverImagemLocal(documento.urlPersistida || documento.url),
    })));
    const soundpad = await Promise.all((demo.soundpad || []).map(async (som) => ({
      ...som,
      urlPersistida: som.urlPersistida || som.url,
      url: await resolverImagemLocal(som.urlPersistida || som.url),
    })));
    const mapas3D = await resolverMapas3DLocais(demo.mapas3D || campanha.mapas_3d || []);
    const doorRecords=await readLocalTokenStates(campanha.id,mapas3D.map(map=>({id:`map3d:${map.id}`})));
    mapas3D.forEach((map,index)=>{map.doorStates=mergeDoorStates(map.doorStates,doorRecords[index]?.posicoes?.doors);});
    campanha.mecanicasEspeciais = normalizeMechanics(demo.mecanicasEspeciais);
    return { ...CAMPANHA_DEMO, ...campanha, modo: demo.modo, combateAtivo: Boolean(demo.combateAtivo), turnoCombate: demo.turnoCombate || null, investigacaoAtiva: Boolean(demo.investigacaoAtiva), iniciativas: demo.iniciativas || {}, documentosInvestigacao, midiaAtivaId: demo.midiaAtivaId || null, cenas, membros: demo.membros || MEMBROS_DEMO, tokens, rolagens: demo.rolagens || CAMPANHA_DEMO.rolagens, inimigos: demo.inimigos || [], musicas: demo.musicas || [], musicaEstado: demo.musicaEstado || null, soundpad, soundpadEstado: demo.soundpadEstado || { ativos: {} }, mapas3D, clima3D: demo.clima3D || null, cenaAtiva: cenas.find((cena) => cena.id === demo.cenaAtivaId) || cenas[0] };
  }

  const { data: campanha, error } = await supabase
    .from("campanhas")
    .select("*")
    .eq("codigo", codigoNormalizado)
    .maybeSingle();
  if (error) throw error;
  if (!campanha) return null;

  const [cenas, membros, tokens, rolagens, inimigos, iniciativas, documentosInvestigacao] = await Promise.all([
    supabase.from("cenas").select("*").eq("campanha_id", campanha.id).order("ordem"),
    supabase.from("membros_campanha").select("*").eq("campanha_id", campanha.id),
    supabase.from("tokens_mapa").select("*").eq("campanha_id", campanha.id),
    supabase.from("rolagens").select("*").eq("campanha_id", campanha.id).order("criado_em", { ascending: false }).limit(30),
    supabase.from("inimigos_campanha").select("*").eq("campanha_id", campanha.id).order("criado_em"),
    supabase.from("iniciativas_campanha").select("*").eq("campanha_id", campanha.id),
    supabase.from("documentos_investigacao").select("id,campanha_id,nome,descricao,categoria,mime_type,arquivo_nome,url,storage_path,visualizar_todos,jogadores_visiveis,criado_em,revelada").eq("campanha_id", campanha.id).order("criado_em", { ascending: false }),
  ]);
  [cenas, membros, tokens, rolagens, inimigos, iniciativas, documentosInvestigacao].forEach(({ error: erro }) => {
    if (erro) throw erro;
  });

  return normalizarCampanha(campanha, cenas.data, membros.data, tokens.data, rolagens.data, inimigos.data, iniciativas.data, documentosInvestigacao.data);
};

export async function membrosLobby(campanhaId, anteriores = []) {
  if (!supabaseConfigurado) return null;
  const { data, error } = await supabase.from('membros_campanha')
    .select('id,ficha_id,nome,criado_em,lobby_jogador').eq('campanha_id', campanhaId).order('criado_em');
  if (error) throw error;
  const portraits = new Map(anteriores.map(member => [member.id, member.lobby_retrato]));
  const added = data.filter(member => !portraits.has(member.id));
  if (added.length) {
    const result = await supabase.from('membros_campanha').select('id,lobby_retrato')
      .eq('campanha_id', campanhaId).in('id', added.map(member => member.id));
    if (result.error) throw result.error;
    result.data.forEach(member => portraits.set(member.id, member.lobby_retrato));
  }
  return data.map(member => ({ ...member, lobby_retrato: portraits.get(member.id) }));
}

export async function codigosLobbies(mestreId) {
  if (!supabaseConfigurado) return [];
  const { data, error } = await supabase.from('campanhas').select('codigo').eq('lobby_mestre', mestreId);
  if (error && !colunaAusente(error, 'lobby_mestre')) throw error;
  return (data || []).map(item => item.codigo);
}

export const listarCampanhas = async () => {
  if (!supabaseConfigurado) return Promise.all(listarCampanhasDemo().map(resolverCapaCampanha));
  const { data, error } = await supabase.from("campanhas").select("*").order("criado_em", { ascending: false });
  if (error) throw error;
  return Promise.all((data || []).map(resolverCapaCampanha));
};

const chaveCapaCampanha = id => `darkness:campaign-cover:${id}`;
export async function resolverCapaCampanha(campanha) {
  const local = typeof campanha.capa_url === 'string' ? null : await readLocalCampaign(chaveCapaCampanha(campanha.id)).catch(() => null);
  const persisted = campanha.capa_url ?? local?.url;
  return persisted === undefined ? campanha : { ...campanha, capa_url: await resolverImagemLocal(persisted), capaPersistida: persisted };
}
export async function salvarCapaCampanha(campanhaId, url) {
  let local = !supabaseConfigurado || campanhaId === 'demo' || String(campanhaId).startsWith('demo-');
  if (!local) {
    const { error } = await supabase.from('campanhas').update({ capa_url: url }).eq('id', campanhaId);
    if (error && !colunaAusente(error, 'capa_url')) throw error;
    local = Boolean(error);
  }
  if (local) await writeLocalCampaign(chaveCapaCampanha(campanhaId), { url });
  return { capa_url: await resolverImagemLocal(url), capaPersistida: url, capaLocal: local };
}

export const listarCampanhasDaFicha = async (fichaId, { resumo = false } = {}) => {
  const id = String(fichaId || "").trim();
  if (!id) return [];
  if (supabaseObrigatorioAusente) {
    throw new Error("O tabletop online nao esta conectado ao Supabase. Configure REACT_APP_SUPABASE_URL e REACT_APP_SUPABASE_ANON_KEY no Vercel e publique novamente.");
  }
  if (!supabaseConfigurado) {
    const campanhas = listarCampanhasDemo();
    if (resumo) {
      const locais = await Promise.all(campanhas.map(campanha => carregarDemo(campanha.id)));
      return campanhas.filter((_, i) => locais[i].membros?.some(membro => membro.ficha_id === id));
    }
    const completas = await Promise.all(campanhas.map((campanha) => buscarCampanhaPorCodigo(campanha.codigo)));
    return completas.filter((campanha) => campanha?.membros?.some((membro) => membro.ficha_id === id));
  }

  const { data: vinculos, error } = await supabase
    .from("membros_campanha")
    .select("campanha_id")
    .eq("ficha_id", id);
  if (error) throw error;
  const ids = [...new Set((vinculos || []).map((item) => item.campanha_id).filter(Boolean))];
  if (!ids.length) return [];

  const { data: campanhas, error: erroCampanhas } = await supabase
    .from("campanhas")
    .select(resumo ? "id,codigo,nome,sistema" : "codigo")
    .in("id", ids)
    .order("criado_em", { ascending: false });
  if (erroCampanhas) throw erroCampanhas;
  if (resumo) return campanhas || [];
  return Promise.all((campanhas || []).map((campanha) => buscarCampanhaPorCodigo(campanha.codigo)));
};

export const criarCampanhaMesa = async (nome, tabletopTipo = "2d", sistema = "absoluto", codigoEscolhido = '') => {
  if (!Object.hasOwn(campaignSystems, sistema)) throw new Error('Sistema de campanha inválido.');
  const personalizado = codigoEscolhido.trim().toUpperCase();
  if (personalizado && !/^[A-Z0-9]{6,10}$/.test(personalizado)) {
    throw new Error('Use de 6 a 10 letras ou números no código da campanha.');
  }
  const tabletop_tipo = tabletopTipo === "3d" ? "3d" : "2d";
  if (tabletop_tipo === '3d') {
    if (supabaseConfigurado) return personalizado ? criarMesa3DRemota(nome, sistema, personalizado) : criarMesa3DRemota(nome, sistema);
    if ((await sessaoMestre())?.papel !== 'proprietario') throw new Error('O Tabletop 3D é exclusivo do proprietário.');
  }
  const codigo = personalizado || `${String(nome || "CAMP").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase().padEnd(4, "X")}${Math.floor(10 + Math.random() * 90)}`;
  if (!supabaseConfigurado) {
    const campanhas = listarCampanhasDemo();
    if (campanhas.some(campanha => campanha.codigo === codigo)) throw new Error('Esse código de campanha já está em uso.');
    const campanha = { id: `demo-${Date.now()}`, codigo, nome: String(nome).trim(), sistema, modo: "cena", tabletop_tipo, criado_em: new Date().toISOString() };
    salvarCampanhasDemo([campanha, ...campanhas]);
    await salvarDemo({ cenas: [], cenaAtivaId: null, modo: "cena", combateAtivo: false, investigacaoAtiva: false, iniciativas: {}, documentosInvestigacao: [], membros: [], tokens: [], mapas3D: [] }, campanha.id);
    return campanha;
  }
  if (sessionStorage.getItem('darkness:master:session')) return criarMesa2DRemota(nome, sistema, codigo);
  const { data: { user } } = await supabase.auth.getUser();
  const payload = { nome: String(nome).trim(), codigo, mestre_id: user?.id || null, tabletop_tipo, sistema };
  let { data, error } = await supabase.from("campanhas").insert(payload).select().single();
  if (colunaAusente(error, 'sistema')) throw new Error('Aplique a migração de sistema da campanha no Supabase.');
  if (error?.code === '23514' && sistema === 'ordem' && error.message?.includes('campanhas_sistema_check')) {
    throw new Error('Aplique a migração de campanhas de Ordem Paranormal no Supabase.');
  }
  if (colunaAusente(error, "tabletop_tipo")) {
    delete payload.tabletop_tipo;
    ({ data, error } = await supabase.from("campanhas").insert(payload).select().single());
  }
  if (error?.code === '23505') throw new Error('Esse código de campanha já está em uso.');
  if (error) throw error;
  return data;
};

export const salvarSistemaCampanha = async (campanhaId, sistema) => {
  if (!Object.hasOwn(campaignSystems, sistema)) throw new Error('Sistema de campanha inválido.');
  if (!supabaseConfigurado) {
    const campanhas = listarCampanhasDemo();
    const atual = campanhas.find(item => item.id === campanhaId);
    if (!atual) throw new Error('Campanha não encontrada.');
    const estado = await carregarDemo(campanhaId);
    if ((estado.membros || []).some(m => m.ficha_id && sheetSystem(m) !== sistema)) throw new Error('Desvincule as fichas de outro sistema antes de alterar o sistema da campanha.');
    const campanha = {...atual, sistema};
    salvarCampanhasDemo(campanhas.map(item => item.id === campanhaId ? campanha : item));
    await salvarDemo(estado, campanhaId);
    return campanha;
  }
  const {data, error} = await supabase.from('campanhas').update({sistema}).eq('id', campanhaId).select().single();
  if (colunaAusente(error, 'sistema')) throw new Error('Aplique a migração de sistema da campanha no Supabase.');
  if (error) throw error;
  return data;
};

export const excluirCampanhaMesa = async (campanhaId) => {
  if (!supabaseConfigurado) {
    salvarCampanhasDemo(listarCampanhasDemo().filter((item) => item.id !== campanhaId));
    await removeLocalCampaign(chaveDemo(campanhaId));
    return;
  }
  const { error } = await supabase.from("campanhas").delete().eq("id", campanhaId);
  if (error) throw error;
};

export const atualizarModoCampanha = async (campanhaId, modo) => {
  if (!supabaseConfigurado || campanhaId === "demo") {
    const demo = await carregarDemo(campanhaId); await salvarDemo({ ...demo, modo }, campanhaId); return;
  }
  const { error } = await supabase.from("campanhas").update({ modo }).eq("id", campanhaId);
  if (error) throw error;
};

export const salvarTurnoCombate = async (campanhaId, turno, expectedRevision=0) => {
  if (!supabaseConfigurado || campanhaId === 'demo' || String(campanhaId).startsWith('demo-')) {
    const demo=await carregarDemo(campanhaId);
    if(!demo.combateAtivo) throw new Error('O combate não está ativo.');
    if((demo.turnoCombate?.revision || 0)!==expectedRevision) throw new Error('O turno foi atualizado em outra tela. Atualize e tente novamente.');
    await salvarDemo({...demo,turnoCombate:turno},campanhaId);
    return turno;
  }
  let query=supabase.from('campanhas').update({turno_combate:turno}).eq('id',campanhaId).eq('combate_ativo',true);
  query=expectedRevision ? query.eq('turno_combate->>revision',String(expectedRevision)) : query.is('turno_combate',null);
  const {data,error}=await query.select('turno_combate').maybeSingle();
  if(colunaAusente(error,'turno_combate')) throw new Error('Aplique a migração turnos_combate_campanha no Supabase para controlar os turnos online.');
  if(error) throw error;
  if(!data) throw new Error('O combate ou o turno mudou em outra tela. Atualize e tente novamente.');
  return data.turno_combate;
};

export const atualizarModoCombate = async (campanhaId, ativo, limparIniciativas = false) => {
  const combateAtivo = Boolean(ativo);
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({
      ...demo,
      combateAtivo,
      turnoCombate: null,
      investigacaoAtiva: combateAtivo ? false : Boolean(demo.investigacaoAtiva),
      iniciativas: limparIniciativas ? {} : (demo.iniciativas || {}),
    }, campanhaId);
    return;
  }
  const payload = { combate_ativo: combateAtivo, turno_combate: null };
  if (combateAtivo) payload.investigacao_ativa = false;
  const { error } = await supabase.from("campanhas").update(payload).eq("id", campanhaId);
  if (error) throw error;
  if (limparIniciativas) {
    const { error: erroLimpeza } = await supabase.from("iniciativas_campanha").delete().eq("campanha_id", campanhaId);
    if (erroLimpeza) throw erroLimpeza;
  }
};

export const atualizarModoInvestigacao = async (campanhaId, ativo, limparIniciativas = false) => {
  const investigacaoAtiva = Boolean(ativo);
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({
      ...demo,
      investigacaoAtiva,
      turnoCombate: null,
      combateAtivo: investigacaoAtiva ? false : Boolean(demo.combateAtivo),
      iniciativas: limparIniciativas ? {} : (demo.iniciativas || {}),
    }, campanhaId);
    return;
  }
  const payload = { investigacao_ativa: investigacaoAtiva, turno_combate: null };
  if (investigacaoAtiva) payload.combate_ativo = false;
  const { error } = await supabase.from("campanhas").update(payload).eq("id", campanhaId);
  if (error) throw error;
  if (limparIniciativas) {
    const { error: erroLimpeza } = await supabase.from("iniciativas_campanha").delete().eq("campanha_id", campanhaId);
    if (erroLimpeza) throw erroLimpeza;
  }
};

export const definirIniciativa = async (campanhaId, fichaId, valor, nome = "") => {
  const ficha = String(fichaId || "").trim();
  if (!ficha) throw new Error("Ficha invalida para iniciativa.");
  const iniciativa = Math.max(0, Number(valor) || 0);

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({
      ...demo,
      iniciativas: { ...(demo.iniciativas || {}), [ficha]: iniciativa },
    }, campanhaId);
    return { campanha_id: campanhaId, ficha_id: ficha, valor: iniciativa, nome };
  }

  const { data, error } = await supabase
    .from("iniciativas_campanha")
    .upsert({ campanha_id: campanhaId, ficha_id: ficha, valor: iniciativa, nome: String(nome || "") }, { onConflict: "campanha_id,ficha_id" })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const removerIniciativa = async (campanhaId, fichaId) => {
  const ficha = String(fichaId || "").trim();
  if (!ficha) return;
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    const iniciativas = { ...(demo.iniciativas || {}) };
    delete iniciativas[ficha];
    await salvarDemo({ ...demo, iniciativas }, campanhaId);
    return;
  }
  const { error } = await supabase.from("iniciativas_campanha").delete().eq("campanha_id", campanhaId).eq("ficha_id", ficha);
  if (error) throw error;
};

export const ativarCena = async (campanhaId, cenaId, modo = "cena", midiaId = null) => {
  if (!supabaseConfigurado || campanhaId === "demo") {
    const demo = await carregarDemo(campanhaId); await salvarDemo({ ...demo, cenaAtivaId: cenaId, modo, midiaAtivaId: midiaId }, campanhaId); return;
  }
  const { error } = await supabase.from("campanhas").update({ cena_ativa_id: cenaId, modo, midia_ativa_id: midiaId }).eq("id", campanhaId);
  if (error) throw error;
};

export const salvarMusicasCampanha = async (campanhaId, musicas) => {
  const normalizadas = (musicas || []).map((musica, indice) => ({
    id: musica.id || `musica-${Date.now()}-${indice}`,
    nome: String(musica.nome || `Musica ${indice + 1}`).trim(),
    url: String(musica.url || "").trim(),
    capa: String(musica.capa || "").trim(),
  })).filter((musica) => musica.url);
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({ ...demo, musicas: normalizadas }, campanhaId);
    return normalizadas;
  }
  const { error } = await supabase.from("campanhas").update({ musicas: normalizadas }).eq("id", campanhaId);
  if (error) throw error;
  return normalizadas;
};

export const ordenarCenasCampanha = async (campanhaId, cenas) => {
  const ordenadas = (cenas || []).map((cena, ordem) => ({ ...cena, ordem }));
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    const ordens = new Map(ordenadas.map((cena) => [cena.id, cena.ordem]));
    const atualizadas = (demo.cenas || [])
      .map((cena) => ({ ...cena, ordem: ordens.get(cena.id) ?? cena.ordem ?? 0 }))
      .sort((a, b) => a.ordem - b.ordem);
    await salvarDemo({ ...demo, cenas: atualizadas }, campanhaId);
    return atualizadas;
  }
  const resultados = await Promise.all(
    ordenadas.map((cena) => supabase.from("cenas").update({ ordem: cena.ordem }).eq("id", cena.id).eq("campanha_id", campanhaId)),
  );
  const falha = resultados.find((resultado) => resultado.error);
  if (falha?.error) throw falha.error;
  return ordenadas;
};

export const salvarMecanicasCampanha = async (campanhaId, state, expectedRevision) => {
  const next = normalizeMechanics(state);
  if (next.revision !== expectedRevision + 1) throw new Error('Revisão de mecânica inválida.');
  const conflict = () => Object.assign(new Error('A mecânica mudou em outra janela. Atualize o painel antes de tentar novamente.'), { code: 'MECHANIC_CONFLICT' });
  if (!supabaseConfigurado || campanhaId === 'demo' || String(campanhaId).startsWith('demo-')) {
    const demo = await carregarDemo(campanhaId);
    if (normalizeMechanics(demo.mecanicasEspeciais).revision !== expectedRevision) throw conflict();
    await salvarDemo({ ...demo, mecanicasEspeciais: next }, campanhaId);
    return next;
  }
  const { data, error } = await supabase.from('campanhas')
    .update({ mecanicas_especiais: next })
    .eq('id', campanhaId).eq('mecanicas_especiais->>revision', String(expectedRevision))
    .select('mecanicas_especiais').maybeSingle();
  if (colunaAusente(error, 'mecanicas_especiais')) throw new Error('Aplique a migração mecanicas_especiais_campanha no Supabase para usar este sistema online.');
  if (error) throw error;
  if (!data) throw conflict();
  return normalizeMechanics(data.mecanicas_especiais);
};

export const atualizarEstadoMusica = async (campanhaId, estado) => {
  const musicaEstado = { ...estado, atualizadoEm: new Date().toISOString() };
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({ ...demo, musicaEstado }, campanhaId);
    return musicaEstado;
  }
  const { error } = await supabase.from("campanhas").update({ musica_estado: musicaEstado }).eq("id", campanhaId);
  if (error) throw error;
  return musicaEstado;
};

export const salvarSoundpadCampanha = async (campanhaId, sons) => {
  const soundpad = (sons || []).map((som, ordem) => ({
    ...som,
    url: urlPersistivel(som.url, som.urlPersistida),
    urlPersistida: undefined,
    ordem,
  }));
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId); await salvarDemo({ ...demo, soundpad }, campanhaId); return soundpad;
  }
  const { error } = await supabase.from("campanhas").update({ soundpad }).eq("id", campanhaId);
  if (error) throw error;
  return soundpad;
};

export const salvarMapas3DCampanha = async (campanhaId, mapas) => {
  const mapas3D = (Array.isArray(mapas) ? mapas : []).map((mapa) => ({
    ...mapa,
    assets: (mapa.assets || []).map((item) => ({
      ...item,
      asset: item.asset ? {
        ...item.asset,
        fileUrl: item.asset.fileUrlPersistida || item.asset.fileUrl,
        dependencies: item.asset.dependenciesPersistidas || item.asset.dependencies,
      } : item.asset,
    })),
  }));
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({ ...demo, mapas3D }, campanhaId);
    return mapas3D;
  }
  const { error } = await supabase.from("campanhas").update({ mapas_3d: mapas3D }).eq("id", campanhaId);
  if (error) throw error;
  return mapas3D;
};

export const salvarPorta3DCampanha = async (campanhaId,mapaId,portaId,open) => {
  const patch={[portaId]:{open:Boolean(open),interactive:true,revision:Date.now()}};
  if(!supabaseConfigurado || campanhaId==='demo' || String(campanhaId).startsWith('demo-')) {
    await writeLocalTokenState(campanhaId,{id:`map3d:${mapaId}`,ficha_id:`map3d:${mapaId}`},'doors',patch);
    return patch;
  }
  const {data,error}=await supabase.from('campanhas').select('mapas_3d').eq('id',campanhaId).single();
  if(error) throw error;
  const mapas=data.mapas_3d || [];
  if(!mapas.some(map=>map.id===mapaId)) throw new Error('Mapa não encontrado na campanha.');
  const updated=mapas.map(map=>map.id===mapaId ? {...map,doorStates:mergeDoorStates(map.doorStates,patch)} : map);
  const {error:writeError}=await supabase.from('campanhas').update({mapas_3d:updated}).eq('id',campanhaId);
  if(writeError) throw writeError;
  return patch;
};

export const salvarClima3DCampanha = async (campanhaId, clima) => {
  const clima3D = { ...(clima || {}), atualizadoEm: new Date().toISOString() };
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({ ...demo, clima3D }, campanhaId);
    return clima3D;
  }
  const { error } = await supabase.from("campanhas").update({ clima_3d: clima3D }).eq("id", campanhaId);
  if (error) throw error;
  return clima3D;
};

const EXTENSOES_MODELO_3D = new Set(["glb", "gltf", "bin", "png", "jpg", "jpeg", "webp", "ktx2", "basis"]);
const LIMITE_ARQUIVO_MODELO_3D = 512 * 1024 * 1024;
const nomeArquivoSeguro = (nome = "arquivo") => String(nome)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-zA-Z0-9._-]+/g, "-")
  .replace(/^-+|-+$/g, "") || "arquivo";

export const enviarModelo3DMapa = async (campanhaId, arquivos, onProgress) => {
  const demo = !supabaseConfigurado || campanhaId === 'demo' || String(campanhaId).startsWith('demo-');
  if (supabaseObrigatorioAusente) throw new Error('Configure o Supabase para usar mapas 3D online.');
  if (!demo && !r2Configurado) throw new Error('Configure o Cloudflare R2 antes de importar modelos 3D. Nenhum arquivo será enviado ao Supabase Storage.');
  const lista = Array.from(arquivos || []);
  const principais = lista.filter((arquivo) => /\.(glb|gltf)$/i.test(arquivo.name));
  if (principais.length !== 1) throw new Error("Selecione um arquivo .glb ou .gltf principal. Para GLTF, inclua também .bin e texturas.");
  if (lista.some((arquivo) => !EXTENSOES_MODELO_3D.has(arquivo.name.split(".").pop()?.toLowerCase()))) {
    throw new Error("Pacote 3D inválido. Use GLB/GLTF com BIN, PNG, JPG, WebP, KTX2 ou Basis.");
  }
  if (lista.some((arquivo) => arquivo.size > LIMITE_ARQUIVO_MODELO_3D)) {
    throw new Error("Cada arquivo do modelo 3D deve ter no máximo 512 MB.");
  }

  const principal = principais[0];
  const pasta = `modelos3d/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const registros = [];
  for (const arquivo of lista) {
    const nome = nomeArquivoSeguro(arquivo.webkitRelativePath || arquivo.name).replaceAll("/", "-");
    if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
      const persistida = await guardarImagemLocal(arquivo, `${campanhaId}-${pasta}-${nome}`);
      registros.push({ arquivo, nome, persistida, url: await resolverImagemLocal(persistida) });
      continue;
    }
    const caminho = `${campanhaId}/${pasta}/${nome}`;
    const { error } = await mediaStorage.from("mapas").upload(caminho, arquivo, {
      upsert: false,
      requireR2: true,
      multipart: true,
      onProgress: (sent, total) => onProgress?.(arquivo.name, sent, total),
      contentType: arquivo.type || (/\.glb$/i.test(arquivo.name) ? "model/gltf-binary" : "application/octet-stream"),
    });
    if (error) throw error;
    const url = mediaStorage.from("mapas").getPublicUrl(caminho).data.publicUrl;
    registros.push({ arquivo, nome, persistida: url, url });
  }

  const registroPrincipal = registros.find((item) => item.arquivo === principal);
  const dependencias = Object.fromEntries(registros
    .filter((item) => item !== registroPrincipal)
    .map((item) => [item.arquivo.webkitRelativePath || item.arquivo.name, item.url]));
  const dependenciasPersistidas = Object.fromEntries(registros
    .filter((item) => item !== registroPrincipal)
    .map((item) => [item.arquivo.webkitRelativePath || item.arquivo.name, item.persistida]));
  return {
    fileUrl: registroPrincipal.url,
    fileUrlPersistida: registroPrincipal.persistida,
    dependencies: dependencias,
    dependenciesPersistidas: dependenciasPersistidas,
    fileName: principal.name,
  };
};
export const atualizarEstadoSoundpad = async (campanhaId, estado) => {
  const soundpadEstado = { ...(estado || {}), atualizadoEm: new Date().toISOString() };
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId); await salvarDemo({ ...demo, soundpadEstado }, campanhaId); return soundpadEstado;
  }
  const { error } = await supabase.from("campanhas").update({ soundpad_estado: soundpadEstado }).eq("id", campanhaId);
  if (error) throw error;
  return soundpadEstado;
};

export const salvarCena = async (campanhaId, cena) => {
  const normalizada = normalizarMidiasCena(cena);
  if (!supabaseConfigurado || campanhaId === "demo") {
    const demo = await carregarDemo(campanhaId);
    const id = cena.id || `cena-${Date.now()}`;
    const nova = {
      ...normalizada,
      imagensCena: normalizada.imagensCena.map((midia) => ({ ...midia, url: String(midia.url || "").startsWith("local-image://") ? midia.url : (midia.urlPersistida || midia.url) })),
      mapasBatalha: normalizada.mapasBatalha.map((midia) => ({ ...midia, url: String(midia.url || "").startsWith("local-image://") ? midia.url : (midia.urlPersistida || midia.url) })),
      cenaEspecial: normalizada.cenaEspecial ? {
        ...normalizada.cenaEspecial,
        cutscene:persistCutsceneSources(normalizada.cenaEspecial.cutscene),
        midiaUrl: urlPersistivel(normalizada.cenaEspecial.midiaUrl, normalizada.cenaEspecial.midiaUrlPersistida),
        audioUrl: urlPersistivel(normalizada.cenaEspecial.audioUrl, normalizada.cenaEspecial.audioUrlPersistida),
      } : null,
      id,
      ordem: cena.ordem ?? demo.cenas.length,
    };
    const cenas = demo.cenas.some((item) => item.id === id) ? demo.cenas.map((item) => item.id === id ? nova : item) : [...demo.cenas, nova];
    await salvarDemo({ ...demo, cenas }, campanhaId); return nova;
  }
  const imagensPersistidas = await Promise.all(normalizada.imagensCena.map(async ({ urlPersistida, ...midia }) => ({
    ...midia,
    url: urlPersistida || midia.url,
    ...(midia.animation ? {animation:await externalizarImagens(midia.animation)} : {}),
  })));
  const mapasPersistidos = normalizada.mapasBatalha.map(({ urlPersistida, ...midia }) => ({
    ...midia,
    url: urlPersistida || midia.url,
    larguraGrade: Number(midia.larguraGrade || cena.larguraGrade || cena.largura_grade || 12),
    alturaGrade: Number(midia.alturaGrade || cena.alturaGrade || cena.altura_grade || 8),
  }));
  const payload = {
    ...(cena.id ? { id: cena.id } : {}), campanha_id: campanhaId, nome: cena.nome,
    descricao: cena.descricao || "", imagem_url: imagensPersistidas[0]?.url || null,
    mapa_url: mapasPersistidos[0]?.url || null, largura_grade: Number(cena.larguraGrade || cena.largura_grade || 12),
    altura_grade: Number(cena.alturaGrade || cena.altura_grade || 8), ordem: Number(cena.ordem || 0),
    pasta: String(cena.pasta || "Sem pasta").trim() || "Sem pasta",
    imagens_cena: imagensPersistidas,
    mapas_batalha: mapasPersistidos,
    dificuldades: normalizada.dificuldades,
    loja_disponivel: Boolean(cena.lojaDisponivel ?? cena.loja_disponivel),
    visualizar_todos: cena.visualizarTodos ?? cena.visualizar_todos ?? true,
    jogadores_visiveis: (cena.visualizarTodos ?? cena.visualizar_todos ?? true)
      ? []
      : [...new Set((cena.jogadoresVisiveis || cena.jogadores_visiveis || []).map(String))],
    cena_especial: cena.cenaEspecial ? {
      ...cena.cenaEspecial,
      cutscene:cena.cenaEspecial.cutscene ? await externalizarImagens(persistCutsceneSources(cena.cenaEspecial.cutscene)) : undefined,
      midiaUrl: urlPersistivel(cena.cenaEspecial.midiaUrl, cena.cenaEspecial.midiaUrlPersistida),
      audioUrl: urlPersistivel(cena.cenaEspecial.audioUrl, cena.cenaEspecial.audioUrlPersistida),
    } : (Object.prototype.hasOwnProperty.call(cena,'cenaEspecial') ? null : (cena.cena_especial || null)),
  };
  let { data, error } = await supabase.from("cenas").upsert(payload).select().single();

  // Retry only missing optional columns; other database errors must remain visible.
  const payloadCompativel = { ...payload };
  for (let attempt = 0; error && attempt < 2; attempt += 1) {
    if (colunaAusente(error, "dificuldades") && "dificuldades" in payloadCompativel) {
      if (Object.values(normalizada.dificuldades).some(value => Number(value) !== 4)) {
        throw new Error("Aplique a migração 038 no Supabase antes de salvar dificuldades personalizadas.");
      }
      delete payloadCompativel.dificuldades;
    } else if (colunaAusente(error, "loja_disponivel") && "loja_disponivel" in payloadCompativel) {
      delete payloadCompativel.loja_disponivel;
    } else break;
    ({ data, error } = await supabase.from("cenas").upsert(payloadCompativel).select().single());
  }

  if (error) throw error;
  return data;
};

export const excluirCena = async (campanhaId, cenaId) => {
  if (!supabaseConfigurado || campanhaId === "demo") {
    const demo = await carregarDemo(campanhaId);
    const cenas = demo.cenas.filter((item) => item.id !== cenaId);
    await salvarDemo({ ...demo, cenas, cenaAtivaId: demo.cenaAtivaId === cenaId ? cenas[0]?.id : demo.cenaAtivaId }, campanhaId); return;
  }
  const { error } = await supabase.from("cenas").delete().eq("id", cenaId).eq("campanha_id", campanhaId);
  if (error) throw error;
};

export const LIMITES_UPLOAD_IMAGEM = {
  cena: { bytes: 25 * 1024 * 1024, rotulo: "25 MB" },
  mapa: { bytes: 25 * 1024 * 1024, rotulo: "25 MB" },
  especial: { bytes: 25 * 1024 * 1024, rotulo: "25 MB" },
  audio: { bytes: 20 * 1024 * 1024, rotulo: "20 MB" },
};
const TIPOS_IMAGEM_PERMITIDOS = new Set(["image/webp", "image/jpeg", "image/png", "image/avif"]);
const TIPOS_ESPECIAIS_PERMITIDOS = new Set([...TIPOS_IMAGEM_PERMITIDOS, "image/gif", "image/apng", "image/bmp", "image/x-icon", "video/mp4", "video/webm"]);

export const validarArquivoImagem = (arquivo, tipo = "cena") => {
  if (!arquivo) return null;
  const limite = LIMITES_UPLOAD_IMAGEM[tipo] || LIMITES_UPLOAD_IMAGEM.cena;
  const tipos = TIPOS_ESPECIAIS_PERMITIDOS;
  if (tipo === "audio" ? !tipoAudioUpload(arquivo) : !tipos.has(specialSceneMime(arquivo))) {
    if (tipo !== "audio") throw new Error("Formato nao permitido. Use GIF, PNG, APNG, JPEG, WebP, AVIF, BMP, ICO, MP4 ou WebM.");
    if (tipo === "audio") throw new Error("Formato de audio nao permitido. Use MP3, OGG, Opus, WAV, WebM, M4A, MP4, AAC ou FLAC.");
    throw new Error("Formato nao permitido. Use WebP, JPEG, PNG ou AVIF.");
  }
  if (arquivo.size > limite.bytes) {
    const nome = tipo === "mapa" ? "O mapa de batalha" : tipo === "especial" ? "A midia especial" : tipo === "audio" ? "A musica" : "A cena estatica";
    throw new Error(`${nome} deve ter no maximo ${limite.rotulo}.`);
  }
  return arquivo;
};

export const enviarImagemCena = async (campanhaId, arquivo, tipo) => {
  if (!arquivo) return null;
  validarArquivoImagem(arquivo, tipo);
  if (tipo !== "audio" && arquivo.type !== specialSceneMime(arquivo)) {
    arquivo = new File([arquivo], arquivo.name, {type:specialSceneMime(arquivo),lastModified:arquivo.lastModified});
  }
  if (!supabaseConfigurado || campanhaId === "demo") {
    if (typeof indexedDB !== "undefined") {
      const chave = `${campanhaId}-${tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      return guardarImagemLocal(arquivo, chave);
    }
    return new Promise((resolve, reject) => { const leitor = new FileReader(); leitor.onload = () => resolve(leitor.result); leitor.onerror = reject; leitor.readAsDataURL(arquivo); });
  }
  const extensao = arquivo.name.split(".").pop()?.toLowerCase() || "webp";
  const sufixo = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10);
  const caminho = `${campanhaId}/${tipo}-${Date.now()}-${sufixo}.${extensao}`;
  const { error } = await mediaStorage.from("mapas").upload(caminho, arquivo, {
    upsert: false,
    ...(tipo === "audio" ? { contentType: tipoAudioUpload(arquivo) } : {}),
    ...(tipo !== "audio" ? { contentType: specialSceneMime(arquivo) } : {}),
  });
  if (error) throw error;
  return mediaStorage.from("mapas").getPublicUrl(caminho).data.publicUrl;
};

export const enviarMidiaCutscene = async (campanhaId, arquivo, tipo) => {
  const srcPersistida=await enviarImagemCena(campanhaId,arquivo,tipo);
  return {src:await resolverImagemLocal(srcPersistida),srcPersistida};
};
export const resolverProjetoCutscene = project => mapCutsceneSources(project,resolverImagemLocal);

export const LIMITE_DOCUMENTO_INVESTIGACAO = { bytes: 12 * 1024 * 1024, rotulo: "12 MB" };
const TIPOS_DOCUMENTO_INVESTIGACAO = new Set([
  "application/pdf",
  "image/webp",
  "image/jpeg",
  "image/png",
  "image/avif",
]);

export const validarArquivoInvestigacao = (arquivo) => {
  if (!arquivo) return null;
  if (!TIPOS_DOCUMENTO_INVESTIGACAO.has(arquivo.type)) {
    throw new Error("Formato nao permitido. Envie PDF, WebP, JPEG, PNG ou AVIF.");
  }
  if (arquivo.size > LIMITE_DOCUMENTO_INVESTIGACAO.bytes) {
    throw new Error(`A evidencia deve ter no maximo ${LIMITE_DOCUMENTO_INVESTIGACAO.rotulo}.`);
  }
  return arquivo;
};

export const salvarDocumentoInvestigacao = async (campanhaId, arquivo, metadados = {}) => {
  validarArquivoInvestigacao(arquivo);
  const categoria = metadados.categoria === "item" ? "item" : "evidencia";
  const nomeBase = String(metadados.nome || arquivo?.name || "Documento").trim() || "Documento";
  const descricao = String(metadados.descricao || "").trim();
  const mimeType = arquivo?.type || "application/octet-stream";
  const revelada = metadados.revelada !== false;
  const visualizarTodos = metadados.visualizarTodos !== false;
  const jogadoresVisiveis = visualizarTodos
    ? []
    : [...new Set((metadados.jogadoresVisiveis || []).map((id) => String(id || "").trim()).filter(Boolean))];

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    let url = "";
    if (typeof indexedDB !== "undefined") {
      const chave = `${campanhaId}-investigacao-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      url = await guardarImagemLocal(arquivo, chave);
    } else {
      url = await new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(leitor.result);
        leitor.onerror = reject;
        leitor.readAsDataURL(arquivo);
      });
    }
    const documento = {
      id: `documento-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      campanha_id: campanhaId,
      nome: nomeBase,
      descricao,
      categoria,
      mime_type: mimeType,
      mimeType,
      arquivo_nome: arquivo?.name || "",
      arquivoNome: arquivo?.name || "",
      url,
      urlPersistida: url,
      revelada,
      visualizar_todos: visualizarTodos,
      visualizarTodos,
      jogadores_visiveis: jogadoresVisiveis,
      jogadoresVisiveis,
      criado_em: new Date().toISOString(),
      criadoEm: new Date().toISOString(),
    };
    await salvarDemo({
      ...demo,
      documentosInvestigacao: [documento, ...(demo.documentosInvestigacao || [])],
    }, campanhaId);
    return { ...documento, url: await resolverImagemLocal(url) };
  }

  const extensao = arquivo.name.split(".").pop()?.toLowerCase() || (mimeType === "application/pdf" ? "pdf" : "bin");
  const sufixo = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 10);
  let storagePath = `${campanhaId}/investigacao/documento-${Date.now()}-${sufixo}.${extensao}`;
  const { data: uploadData, error: erroUpload } = await mediaStorage
    .from("evidencias")
    .upload(storagePath, arquivo, { upsert: false, contentType: mimeType });
  if (erroUpload) {
    throw new Error(
      `Falha no armazenamento de evidencias: ${erroUpload.message || "upload recusado"}`,
    );
  }

  storagePath = uploadData?.path || storagePath;
  const url = mediaStorage.from("evidencias").getPublicUrl(storagePath).data.publicUrl;
  let { data, error } = await supabase
    .from("documentos_investigacao")
    .insert({
      campanha_id: campanhaId,
      nome: nomeBase,
      descricao,
      categoria,
      mime_type: mimeType,
      arquivo_nome: arquivo.name,
      url,
      storage_path: storagePath,
      revelada,
      visualizar_todos: visualizarTodos,
      jogadores_visiveis: jogadoresVisiveis,
    })
    .select()
    .single();
  const colunasVisibilidadeAusentes =
    error &&
    /(?:jogadores_visiveis|visualizar_todos).*?(?:schema cache|could not find|not exist)/i.test(
      error.message || "",
    );
  if (colunasVisibilidadeAusentes) {
    ({ data, error } = await supabase
      .from("documentos_investigacao")
      .insert({
        campanha_id: campanhaId,
        nome: nomeBase,
        descricao,
        categoria,
        mime_type: mimeType,
        arquivo_nome: arquivo.name,
        url,
        storage_path: storagePath,
      })
      .select()
      .single());
  }
  if (error) {
    await mediaStorage.from("evidencias").remove([storagePath]).catch(() => {});
    throw new Error(
      `Arquivo enviado, mas o registro do documento falhou: ${error.message || "gravacao recusada"}`,
    );
  }
  return {
    ...data,
    mimeType: data.mime_type,
    arquivoNome: data.arquivo_nome,
    storagePath: data.storage_path,
    criadoEm: data.criado_em,
    revelada: data.revelada ?? true,
    visualizarTodos: data.visualizar_todos ?? true,
    jogadoresVisiveis: Array.isArray(data.jogadores_visiveis)
      ? data.jogadores_visiveis.map(String)
      : [],
  };
};

const tabelaConteudoComputadorAusente = (error) =>
  /conteudos_computador.*(?:schema cache|could not find|does not exist|relation)/i.test(
    error?.message || "",
  );
const imagemComputadorEmDataUrl = (valor) =>
  typeof valor === "string" && /^data:image\/(?:webp|jpeg|png|avif);base64,/i.test(valor);
const extensaoImagemComputador = (mimeType) => ({
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/avif": "avif",
}[mimeType] || "bin");
const caminhosImagensComputador = (content) =>
  [...(content?.files || []), ...(content?.emails || [])]
    .map((item) => item?.imageStoragePath)
    .filter((path) => typeof path === "string" && path.includes("/computadores/"));

const enviarImagemComputador = async (campanhaId, documentoId, dataUrl) => {
  const resposta = await fetch(dataUrl);
  const arquivo = await resposta.blob();
  if (!["image/webp", "image/jpeg", "image/png", "image/avif"].includes(arquivo.type)) {
    throw new Error("Formato de imagem do computador nao permitido.");
  }
  if (arquivo.size > LIMITE_DOCUMENTO_INVESTIGACAO.bytes) {
    throw new Error(`A imagem do computador deve ter no maximo ${LIMITE_DOCUMENTO_INVESTIGACAO.rotulo}.`);
  }
  const sufixo = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  let storagePath = `${campanhaId}/computadores/${documentoId}/imagem-${sufixo}.${extensaoImagemComputador(arquivo.type)}`;
  const { data: uploadData, error } = await mediaStorage.from("evidencias").upload(storagePath, arquivo, {
    upsert: false,
    contentType: arquivo.type,
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Nao foi possivel armazenar a imagem do computador: ${error.message}`);
  storagePath = uploadData?.path || storagePath;
  const image = mediaStorage.from("evidencias").getPublicUrl(storagePath).data.publicUrl;
  return { image, imageStoragePath: storagePath };
};

const prepararImagensConteudoComputador = async (campanhaId, documentoId, content) => {
  const novosCaminhos = [];
  const prepararItem = async (item) => {
    if (!imagemComputadorEmDataUrl(item?.image)) return item;
    const imagem = await enviarImagemComputador(campanhaId, documentoId, item.image);
    novosCaminhos.push(imagem.imageStoragePath);
    return { ...item, ...imagem };
  };
  try {
    const [files, emails] = await Promise.all([
      Promise.all(content.files.map(prepararItem)),
      Promise.all(content.emails.map(prepararItem)),
    ]);
    return { content: { ...content, files, emails }, novosCaminhos };
  } catch (error) {
    if (novosCaminhos.length) {
      await mediaStorage.from("evidencias").remove(novosCaminhos).catch(() => {});
    }
    throw error;
  }
};

export const lerConteudoComputador = async (campanhaId, documentoId) => {
  if (!supabaseConfigurado || String(campanhaId).startsWith("demo")) {
    return (await carregarDemo(campanhaId)).documentosInvestigacao?.find(
      (d) => String(d.id) === String(documentoId),
    )?.conteudo_interativo ?? null;
  }
  const { data, error } = await supabase
    .from("conteudos_computador")
    .select("conteudo")
    .eq("campanha_id", campanhaId)
    .eq("documento_id", documentoId)
    .maybeSingle();
  if (!error) return data?.conteudo ?? null;
  if (!tabelaConteudoComputadorAusente(error)) {
    throw new Error(`Não foi possível carregar o PC: ${error.message}`);
  }
  const { data: legado, error: erroLegado } = await supabase
    .from("documentos_investigacao")
    .select("conteudo_interativo")
    .eq("campanha_id", campanhaId)
    .eq("id", documentoId)
    .single();
  if (erroLegado) throw new Error(`Não foi possível carregar o PC: ${erroLegado.message}`);
  return legado.conteudo_interativo;
};

export const salvarConteudoComputador = async (
  campanhaId,
  documentoId,
  content,
  conteudoAnterior = null,
) => {
  if (!content || !["pages", "messages", "files", "emails"].every((k) => Array.isArray(content[k]))) {
    throw new Error("Conteúdo do PC inválido.");
  }
  if (!supabaseConfigurado || String(campanhaId).startsWith("demo")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({
      ...demo,
      documentosInvestigacao: (demo.documentosInvestigacao || []).map((d) =>
        String(d.id) === String(documentoId) ? { ...d, conteudo_interativo: content } : d,
      ),
    }, campanhaId);
    return content;
  }

  const preparado = await prepararImagensConteudoComputador(campanhaId, documentoId, content);
  let erroGravacao = null;
  const { error } = await supabase
    .from("conteudos_computador")
    .upsert({
      documento_id: documentoId,
      campanha_id: campanhaId,
      conteudo: preparado.content,
      atualizado_em: new Date().toISOString(),
    }, { onConflict: "documento_id" })
    .select("documento_id")
    .single();
  if (error && tabelaConteudoComputadorAusente(error)) {
    const { error: erroLegado } = await supabase
      .from("documentos_investigacao")
      .update({ conteudo_interativo: preparado.content })
      .eq("campanha_id", campanhaId)
      .eq("id", documentoId)
      .select("id")
      .single();
    erroGravacao = erroLegado;
  } else {
    erroGravacao = error;
  }
  if (erroGravacao) {
    if (preparado.novosCaminhos.length) {
      await mediaStorage.from("evidencias").remove(preparado.novosCaminhos).catch(() => {});
    }
    throw new Error(erroGravacao.message);
  }

  const caminhosAtuais = new Set(caminhosImagensComputador(preparado.content));
  const caminhosObsoletos = caminhosImagensComputador(conteudoAnterior)
    .filter((path) => !caminhosAtuais.has(path));
  if (caminhosObsoletos.length) {
    const { error: erroLimpeza } = await mediaStorage.from("evidencias").remove(caminhosObsoletos);
    if (erroLimpeza) console.warn("Conteudo salvo, mas imagens antigas nao puderam ser removidas.", erroLimpeza);
  }
  return preparado.content;
};

export const ouvirConteudoComputador = (campanhaId, documentoId, aoMudar) => {
  if (!campanhaId || !documentoId || typeof aoMudar !== "function") return () => {};
  if (!supabaseConfigurado || String(campanhaId).startsWith("demo")) {
    const atualizar = () => {
      lerConteudoComputador(campanhaId, documentoId)
        .then(aoMudar)
        .catch(() => {});
    };
    const chave = chaveDemo(campanhaId);
    const aoAlterarStorage = (event) => {
      if (event.key === chave) atualizar();
    };
    const aoAlterarLocal = (event) => {
      if (event.detail?.campanhaId === campanhaId) atualizar();
    };
    window.addEventListener("storage", aoAlterarStorage);
    window.addEventListener("darkness:campanha-demo", aoAlterarLocal);
    return () => {
      window.removeEventListener("storage", aoAlterarStorage);
      window.removeEventListener("darkness:campanha-demo", aoAlterarLocal);
    };
  }

  const canal = supabase
    .channel(`computador:${campanhaId}:${documentoId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "conteudos_computador",
        filter: `documento_id=eq.${documentoId}`,
      },
      (evento) => {
        if (String(evento.new?.campanha_id) !== String(campanhaId)) return;
        aoMudar(evento.new?.conteudo ?? null);
      },
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "documentos_investigacao",
        filter: `id=eq.${documentoId}`,
      },
      (evento) => {
        if (String(evento.new?.campanha_id) !== String(campanhaId)) return;
        if (evento.new?.conteudo_interativo !== undefined) {
          aoMudar(evento.new.conteudo_interativo ?? null);
        }
      },
    )
    .subscribe();
  return () => {
    supabase.removeChannel(canal);
  };
};

export const salvarEvidenciaInterativa = async (campanhaId, metadados = {}) => {
  const modelo = ["modern-pc", "cassete"].includes(metadados.modeloInterativo) ? metadados.modeloInterativo : "msdos";
  if (modelo === "cassete" && !metadados.audioUrl) throw new Error("Selecione um áudio para a fita cassete.");
  const nomePadrao = modelo === "cassete" ? "Fita cassete" : modelo === "modern-pc" ? "Computador moderno" : "Terminal MS-DOS";
  const nome = String(metadados.nome || nomePadrao).trim() || nomePadrao;
  const descricao = String(metadados.descricao || (modelo === "cassete" ? "Gravação encontrada durante a investigação." : "Computador encontrado durante a investigacao.")).trim();
  const visualizarTodos = metadados.visualizarTodos !== false;
  const revelada = metadados.revelada !== false;
  const jogadoresVisiveis = visualizarTodos
    ? []
    : [...new Set((metadados.jogadoresVisiveis || []).map((id) => String(id || "").trim()).filter(Boolean))];
  const registro = {
    campanha_id: campanhaId,
    nome,
    descricao,
    categoria: "interativa",
    mime_type: modelo === "cassete" ? "application/x-darkness-cassete" : modelo === "modern-pc" ? "application/x-darkness-modern-pc" : "application/x-darkness-msdos",
    arquivo_nome: modelo === "cassete" ? "Fita cassete" : modelo === "modern-pc" ? "Computador moderno" : "MS-DOS 6.13",
    url: modelo === "cassete" ? metadados.audioUrl : modelo === "modern-pc" ? "/interactive/modern-pc/index.html" : "/interactive/ms-dos/index.html",
    storage_path: modelo === "cassete" ? "interactive:cassete" : modelo === "modern-pc" ? "interactive:modern-pc" : "interactive:msdos",
    revelada,
    visualizar_todos: visualizarTodos,
    jogadores_visiveis: jogadoresVisiveis,
  };

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    const documento = {
      ...registro,
      id: `interativo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      criado_em: new Date().toISOString(),
    };
    await salvarDemo({
      ...demo,
      documentosInvestigacao: [documento, ...(demo.documentosInvestigacao || [])],
    }, campanhaId);
    return { ...documento, urlPersistida: documento.url, url: await resolverImagemLocal(documento.url) };
  }

  const { data, error } = await supabase
    .from("documentos_investigacao")
    .insert(registro)
    .select()
    .single();
  if (error) throw new Error(`Nao foi possivel criar a evidencia interativa: ${error.message}`);
  return {
    ...data,
    mimeType: data.mime_type,
    arquivoNome: data.arquivo_nome,
    storagePath: data.storage_path,
    criadoEm: data.criado_em,
    revelada: data.revelada ?? true,
    visualizarTodos: data.visualizar_todos ?? true,
    jogadoresVisiveis: Array.isArray(data.jogadores_visiveis)
      ? data.jogadores_visiveis.map(String)
      : [],
  };
};

export const atualizarVisibilidadeDocumentoInvestigacao = async (
  campanhaId,
  documentoId,
  visibilidade = {},
) => {
  if (!campanhaId || !documentoId) {
    throw new Error("Documento invalido para atualizar a visibilidade.");
  }

  const visualizarTodos = visibilidade.visualizarTodos !== false;
  const jogadoresVisiveis = visualizarTodos
    ? []
    : [...new Set(
        (visibilidade.jogadoresVisiveis || [])
          .map((id) => String(id || "").trim())
          .filter(Boolean),
      )];

  if (!visualizarTodos && !jogadoresVisiveis.length) {
    throw new Error("Selecione pelo menos um jogador para visualizar o documento.");
  }

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    let atualizado = null;
    const documentos = (demo.documentosInvestigacao || []).map((item) => {
      if (String(item.id) !== String(documentoId)) return item;
      atualizado = {
        ...item,
        visualizar_todos: visualizarTodos,
        visualizarTodos,
        jogadores_visiveis: jogadoresVisiveis,
        jogadoresVisiveis,
      };
      return atualizado;
    });
    if (!atualizado) throw new Error("Documento nao encontrado.");
    await salvarDemo({ ...demo, documentosInvestigacao: documentos }, campanhaId);
    return atualizado;
  }

  const { data, error } = await supabase
    .from("documentos_investigacao")
    .update({
      visualizar_todos: visualizarTodos,
      jogadores_visiveis: jogadoresVisiveis,
    })
    .eq("id", documentoId)
    .eq("campanha_id", campanhaId)
    .select()
    .single();
  if (error) throw error;

  return {
    ...data,
    mimeType: data.mime_type,
    arquivoNome: data.arquivo_nome,
    storagePath: data.storage_path,
    criadoEm: data.criado_em,
    visualizarTodos: data.visualizar_todos ?? true,
    jogadoresVisiveis: Array.isArray(data.jogadores_visiveis)
      ? data.jogadores_visiveis.map(String)
      : [],
  };
};

export const atualizarRevelacaoDocumentoInvestigacao = async (
  campanhaId,
  documentoId,
  revelada = true,
) => {
  if (!campanhaId || !documentoId) {
    throw new Error("Documento invalido para atualizar a revelacao.");
  }

  const valor = revelada !== false;
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    let atualizado = null;
    const documentos = (demo.documentosInvestigacao || []).map((item) => {
      if (String(item.id) !== String(documentoId)) return item;
      atualizado = { ...item, revelada: valor };
      return atualizado;
    });
    if (!atualizado) throw new Error("Documento nao encontrado.");
    await salvarDemo({ ...demo, documentosInvestigacao: documentos }, campanhaId);
    return atualizado;
  }

  const { data, error } = await supabase
    .from("documentos_investigacao")
    .update({ revelada: valor })
    .eq("id", documentoId)
    .eq("campanha_id", campanhaId)
    .select()
    .single();
  if (error) throw error;

  return {
    ...data,
    mimeType: data.mime_type,
    arquivoNome: data.arquivo_nome,
    storagePath: data.storage_path,
    criadoEm: data.criado_em,
    revelada: data.revelada ?? true,
    visualizarTodos: data.visualizar_todos ?? true,
    jogadoresVisiveis: Array.isArray(data.jogadores_visiveis)
      ? data.jogadores_visiveis.map(String)
      : [],
  };
};

export const excluirDocumentoInvestigacao = async (campanhaId, documento) => {
  const id = typeof documento === "string" ? documento : documento?.id;
  if (!id) return;

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({
      ...demo,
      documentosInvestigacao: (demo.documentosInvestigacao || []).filter((item) => item.id !== id),
    }, campanhaId);
    return;
  }

  const registro = typeof documento === "object" ? documento : null;
  const storagePath = registro?.storagePath || registro?.storage_path;
  let imagensComputador = [];
  if (String(registro?.mimeType || registro?.mime_type || "").includes("modern-pc")) {
    try {
      imagensComputador = caminhosImagensComputador(
        await lerConteudoComputador(campanhaId, id),
      );
    } catch (error) {
      console.warn("Nao foi possivel listar as imagens do computador removido.", error);
    }
  }
  const { error } = await supabase
    .from("documentos_investigacao")
    .delete()
    .eq("id", id)
    .eq("campanha_id", campanhaId);
  if (error) throw error;
  const caminhosStorage = [
    ...imagensComputador,
    ...(storagePath && !String(storagePath).startsWith("interactive:") ? [storagePath] : []),
  ];
  if (caminhosStorage.length) {
    const { error: erroStorage } = await mediaStorage.from("evidencias").remove(caminhosStorage);
    if (erroStorage) console.warn("Documento removido da mesa, mas o arquivo nao pode ser apagado do Storage.", erroStorage);
  }
};

export const moverToken = async (tokenId, x, y, mapaChave = "mapa-principal") => {
  if (!supabaseConfigurado || String(tokenId).startsWith("demo")) {
    const campanhaId = (await Promise.all(listarCampanhasDemo().map(async campanha => ({id:campanha.id, estado:await carregarDemo(campanha.id)})))).find(({estado}) => (estado.tokens || []).some(token => token.id === tokenId))?.id || "demo";
    const estado = await carregarDemo(campanhaId);
    await salvarDemo({ ...estado, tokens: (estado.tokens || TOKENS_DEMO).map((token) => token.id === tokenId ? { ...token, x, y, posicoes: { ...(token.posicoes || {}), [mapaChave]: { x, y } } } : token) }, campanhaId);
    return;
  }
  const { data, error } = await supabase.rpc("mover_token_tabletop", {
    token_alvo: tokenId,
    nova_x: x,
    nova_y: y,
    mapa_chave: mapaChave,
  });
  if (error) {
    const { data: tokenAtual, error: erroConsulta } = await supabase
      .from("tokens_mapa")
      .select("*")
      .eq("id", tokenId)
      .single();
    if (erroConsulta) throw error;
    const { data: atualizado, error: erroAtualizacao } = await supabase
      .from("tokens_mapa")
      .update({
        x,
        y,
        posicoes: {
          ...(tokenAtual.posicoes || {}),
          [mapaChave]: { x, y },
        },
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", tokenId)
      .select()
      .maybeSingle();
    if (erroAtualizacao) throw erroAtualizacao;
    if (!atualizado) {
      throw new Error("O Supabase recusou a gravacao do token. Aplique a migracao 016 de permissoes.");
    }
    return atualizado;
  }
  const tokenAtualizado = Array.isArray(data) ? data[0] : data;
  if (!tokenAtualizado) throw new Error("O Supabase nao confirmou a nova posicao do token.");
  return tokenAtualizado;
};

const atualizarEstadoTokenMapa = async (tokenId, mapaChave, mudanca) => {
  if (supabaseConfigurado && !String(tokenId).startsWith("demo")) mudanca = await externalizarImagens(mudanca);
  const chaveEstado = chaveEstadoTokenMapa(mapaChave);

  if (!supabaseConfigurado || String(tokenId).startsWith("demo")) {
    const campanhaId = (await Promise.all(listarCampanhasDemo().map(async campanha => ({id:campanha.id, estado:await carregarDemo(campanha.id)})))).find(({estado}) => (estado.tokens || []).some(token => token.id === tokenId))?.id || "demo";
    const estado = await carregarDemo(campanhaId);
    if(mapaChave.startsWith('tabletop3d:')) {
      const token=(estado.tokens || TOKENS_DEMO).find(item=>item.id===tokenId);
      if(!token) throw new Error('Token não encontrado nesta campanha.');
      return writeLocalTokenState(campanhaId,token,chaveEstado,mudanca);
    }
    let atualizado = null;
    const tokens = (estado.tokens || TOKENS_DEMO).map((token) => {
      if (token.id !== tokenId) return token;
      const estadoAtual = token.posicoes?.[chaveEstado] || {};
      atualizado = {
        ...token,
        posicoes: {
          ...(token.posicoes || {}),
          [chaveEstado]: { ...estadoAtual, ...mudanca },
        },
      };
      return atualizado;
    });
    await salvarDemo({ ...estado, tokens }, campanhaId);
    return atualizado;
  }

  const { data: tokenAtual, error: erroConsulta } = await supabase
    .from("tokens_mapa")
    .select("*")
    .eq("id", tokenId)
    .single();
  if (erroConsulta) throw erroConsulta;

  const estadoAtual = tokenAtual.posicoes?.[chaveEstado] || {};
  const { data, error } = await supabase
    .from("tokens_mapa")
    .update({
      posicoes: {
        ...(tokenAtual.posicoes || {}),
        [chaveEstado]: { ...estadoAtual, ...mudanca },
      },
      atualizado_em: new Date().toISOString(),
    })
    .eq("id", tokenId)
    .select()
    .single();
  if (error) throw error;
  return { ...data, ...mudanca };
};

export const definirVisibilidadeToken = (tokenId, oculto, mapaChave = "mapa-principal") =>
  atualizarEstadoTokenMapa(tokenId, mapaChave, { oculto: Boolean(oculto), removido: false });

export const configurarLanternaToken = (tokenId, lanterna, mapaChave = "mapa-principal") =>
  atualizarEstadoTokenMapa(tokenId, mapaChave, {
    lanterna: {
      ativa: Boolean(lanterna?.ativa),
      alcance: Math.max(4, Math.min(60, Number(lanterna?.alcance) || 18)),
      cor: String(lanterna?.cor || "#f4c76b"),
      direcao: Number(lanterna?.direcao) || 0,
      abertura: Math.max(20, Math.min(140, Number(lanterna?.abertura) || 70)),
    },
  });

export const definirRotacaoToken = (tokenId, rotacao, mapaChave = "mapa-principal") =>
  atualizarEstadoTokenMapa(tokenId, mapaChave, {
    rotacao: Number(rotacao) || 0,
  });

export const definirTamanhoToken = (tokenId, tamanho, mapaChave = "mapa-principal") =>
  atualizarEstadoTokenMapa(tokenId, mapaChave, {
    tamanho: Math.max(0.5, Math.min(3, Number(tamanho) || 1)),
  });

export const removerTokenDoMapa = (tokenId) =>
  atualizarEstadoTokenMapa(tokenId, "global", { removido: true });

export const registrarRolagem = async (campanhaId, autorNome, rolagem) => {
  const registro = {
    id: `rolagem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    campanha_id: campanhaId,
    autor_nome: autorNome || "Jogador",
    expressao: rolagem.formula || rolagem.label || rolagem.nome || rolagem.tipo || "Teste",
    resultado: Number(rolagem.total ?? rolagem.resultado ?? rolagem.maiorResultado ?? rolagem.best) || 0,
    detalhes: rolagem,
    criado_em: new Date().toISOString(),
  };

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({ ...demo, rolagens: [registro, ...(demo.rolagens || [])].slice(0, 30) }, campanhaId);
    return registro;
  }

  const { data: { user } } = await supabase.auth.getUser();
  const { id, criado_em, ...dados } = registro;
  const { data, error } = await supabase.from("rolagens").insert({ ...dados, usuario_id: user?.id || null }).select().single();
  if (error) throw error;
  return data;
};

export const vincularFicha = async (campanhaId, fichaId, personagem) => {
  const card = {
    ...(personagem?.lobby_jogador ? { lobby_jogador: personagem.lobby_jogador } : {}),
    ...(personagem?.lobby_retrato ? { lobby_retrato: personagem.lobby_retrato } : {}),
  };
  if (!supabaseConfigurado || campanhaId === 'demo') {
    const campanha = listarCampanhasDemo().find(item => item.id === campanhaId);
    if (campanha?.sistema && campanhaId !== 'demo' && sheetSystem({ fichaId }) !== campanha.sistema) throw new Error('Esta ficha pertence a outro sistema.');
  }
  const nome = personagem?.nome || fichaId;
  const hashFicha = Array.from(String(fichaId)).reduce(
    (total, caractere) => ((total * 31) + caractere.charCodeAt(0)) >>> 0,
    7,
  );
  const posicaoToken = {
    x: 22 + (hashFicha % 5) * 14,
    y: 24 + (Math.floor(hashFicha / 5) % 4) * 17,
  };
  if (!supabaseConfigurado || campanhaId === "demo") {
    const demo = await carregarDemo(campanhaId);
    const membroExistente = demo.membros?.find((item) => item.ficha_id === fichaId);
    const tokenExistente = demo.tokens?.some((item) => item.ficha_id === fichaId);
    const membro = membroExistente || { id: `demo-m-${Date.now()}-${fichaId}`, ficha_id: fichaId, nome, papel: "jogador", criado_em: new Date().toISOString(), ...card };
    const token = { id: `demo-t-${Date.now()}-${fichaId}`, ficha_id: fichaId, nome, ...posicaoToken };
    await salvarDemo({
      ...demo,
      membros: membroExistente ? demo.membros : [...(demo.membros || []), membro],
      tokens: tokenExistente ? demo.tokens : [...(demo.tokens || []), token],
    }, campanhaId);
    return membro;
  }

  const [consultaMembro, consultaToken] = await Promise.all([
    supabase.from("membros_campanha").select("*").eq("campanha_id", campanhaId).eq("ficha_id", fichaId).maybeSingle(),
    supabase.from("tokens_mapa").select("id").eq("campanha_id", campanhaId).eq("ficha_id", fichaId).maybeSingle(),
  ]);
  if (consultaMembro.error || consultaToken.error) throw consultaMembro.error || consultaToken.error;

  let membro = consultaMembro.data;
  if (!membro) {
    const resultadoMembro = await supabase.from("membros_campanha").insert({ campanha_id: campanhaId, ficha_id: fichaId, nome, papel: "jogador", ...card }).select().single();
    if (resultadoMembro.error) throw resultadoMembro.error;
    membro = resultadoMembro.data;
  }
  if (!consultaToken.data) {
    const { error: tokenError } = await supabase.from("tokens_mapa").insert({ campanha_id: campanhaId, ficha_id: fichaId, nome, ...posicaoToken });
    if (tokenError) throw tokenError;
  }
  return membro;
};

export const posicionarFichaNoMapa = async (campanhaId, fichaId, personagem, x, y, mapaChave = "mapa-principal") => {
  await vincularFicha(campanhaId, fichaId, personagem);
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    const token = (demo.tokens || []).find((item) => item.ficha_id === fichaId);
    if (!token) throw new Error("Nao foi possivel criar o token desta ficha.");
    const chaveEstado = chaveEstadoTokenMapa(mapaChave);
    const atualizado = { ...token, x, y, oculto: false, removido: false, posicoes: { ...(token.posicoes || {}), [mapaChave]: { x, y }, [chaveEstado]: { oculto: false, removido: false }, [CHAVE_ESTADO_GLOBAL_TOKEN]: { ...(token.posicoes?.[CHAVE_ESTADO_GLOBAL_TOKEN] || {}), removido: false } } };
    await salvarDemo({ ...demo, tokens: demo.tokens.map((item) => item.id === token.id ? atualizado : item) }, campanhaId);
    return atualizado;
  }
  const { data: token, error: erroToken } = await supabase.from("tokens_mapa").select("*").eq("campanha_id", campanhaId).eq("ficha_id", fichaId).maybeSingle();
  if (erroToken) throw erroToken;
  if (!token) throw new Error("Nao foi possivel criar o token desta ficha.");
  const chaveEstado = chaveEstadoTokenMapa(mapaChave);
  const { data, error } = await supabase.from("tokens_mapa").update({ x, y, posicoes: { ...(token.posicoes || {}), [mapaChave]: { x, y }, [chaveEstado]: { oculto: false, removido: false }, [CHAVE_ESTADO_GLOBAL_TOKEN]: { ...(token.posicoes?.[CHAVE_ESTADO_GLOBAL_TOKEN] || {}), removido: false } } }).eq("id", token.id).select().single();
  if (error) throw error;
  return { ...data, oculto: false, removido: false };
};

export const posicionarInimigoNoMapa = async (campanhaId, inimigo, x, y, mapaChave = "mapa-principal") => {
  const referencia = String(inimigo?.inimigo_ref || inimigo?.id || "inimigo");
  const fichaId = `inimigo:${referencia}`;
  const nome = inimigo?.nome || "Inimigo";
  const imagemUrl = inimigo?.fotoPerfil || inimigo?.imagem || inimigo?.imagem_url || "/OAbsoluto.webp";

  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    const existente = (demo.tokens || []).find((item) => item.ficha_id === fichaId);
    const token = existente
      ? { ...existente, nome, imagem_url: imagemUrl, x, y, oculto: false, removido: false, posicoes: { ...(existente.posicoes || {}), [mapaChave]: { x, y }, [chaveEstadoTokenMapa(mapaChave)]: { oculto: false, removido: false }, [CHAVE_ESTADO_GLOBAL_TOKEN]: { ...(existente.posicoes?.[CHAVE_ESTADO_GLOBAL_TOKEN] || {}), removido: false } } }
      : { id: `demo-token-inimigo-${Date.now()}-${referencia}`, ficha_id: fichaId, nome, imagem_url: imagemUrl, x, y, oculto: false, removido: false, posicoes: { [mapaChave]: { x, y }, [chaveEstadoTokenMapa(mapaChave)]: { oculto: false, removido: false }, [CHAVE_ESTADO_GLOBAL_TOKEN]: { removido: false } } };
    await salvarDemo({
      ...demo,
      tokens: existente
        ? demo.tokens.map((item) => item.id === existente.id ? token : item)
        : [...(demo.tokens || []), token],
    }, campanhaId);
    return token;
  }

  const { data: existente, error: erroConsulta } = await supabase
    .from("tokens_mapa")
    .select("*")
    .eq("campanha_id", campanhaId)
    .eq("ficha_id", fichaId)
    .maybeSingle();
  if (erroConsulta) throw erroConsulta;

  if (existente) {
    const chaveEstado = chaveEstadoTokenMapa(mapaChave);
    const { data, error } = await supabase.from("tokens_mapa").update({ nome, imagem_url: imagemUrl, x, y, posicoes: { ...(existente.posicoes || {}), [mapaChave]: { x, y }, [chaveEstado]: { oculto: false, removido: false }, [CHAVE_ESTADO_GLOBAL_TOKEN]: { ...(existente.posicoes?.[CHAVE_ESTADO_GLOBAL_TOKEN] || {}), removido: false } } }).eq("id", existente.id).select().single();
    if (error) throw error;
    return { ...data, oculto: false, removido: false };
  }

  const chaveEstado = chaveEstadoTokenMapa(mapaChave);
  const { data, error } = await supabase.from("tokens_mapa").insert({ campanha_id: campanhaId, ficha_id: fichaId, nome, imagem_url: imagemUrl, x, y, posicoes: { [mapaChave]: { x, y }, [chaveEstado]: { oculto: false, removido: false }, [CHAVE_ESTADO_GLOBAL_TOKEN]: { removido: false } } }).select().single();
  if (error) throw error;
  return { ...data, oculto: false, removido: false };
};

export const desvincularFicha = async (campanhaId, fichaId) => {
  if (!supabaseConfigurado || campanhaId === "demo") {
    const demo = await carregarDemo(campanhaId);
    await salvarDemo({ ...demo, membros: (demo.membros || []).filter((item) => item.ficha_id !== fichaId), tokens: (demo.tokens || []).filter((item) => item.ficha_id !== fichaId) }, campanhaId);
    return;
  }
  const [{ error: membroError }, { error: tokenError }] = await Promise.all([
    supabase.from("membros_campanha").delete().eq("campanha_id", campanhaId).eq("ficha_id", fichaId),
    supabase.from("tokens_mapa").delete().eq("campanha_id", campanhaId).eq("ficha_id", fichaId),
  ]);
  if (membroError || tokenError) throw membroError || tokenError;
};

export const vincularInimigo = async (campanhaId, record) => {
  const inimigo = await portableEncounter(record);
  const referencia = String(inimigo.id || inimigo.fichaId);
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    if ((demo.inimigos || []).some((item) => String(item.inimigo_ref || item.id) === referencia)) return;
    const registro = { ...inimigo, id: `inimigo-mesa-${Date.now()}`, inimigo_ref: referencia };
    await salvarDemo({ ...demo, inimigos: [...(demo.inimigos || []), registro] }, campanhaId);
    return registro;
  }
  const { data, error } = await supabase.from("inimigos_campanha").insert({ campanha_id: campanhaId, inimigo_ref: referencia, nome: inimigo.nome || "Inimigo", dados: inimigo }).select().single();
  if (error) throw error;
  return { ...(data.dados || {}), ...data };
};

export const desvincularInimigo = async (campanhaId, inimigoId) => {
  const matches=key=>key===`npc:${inimigoId}` || key.startsWith(`inimigo:${inimigoId}:`);
  if (!supabaseConfigurado || campanhaId === 'demo' || String(campanhaId).startsWith('demo-')) {
    const demo=await carregarDemo(campanhaId);
    const enemy=(demo.inimigos || []).find(item=>item.id===inimigoId);
    const refs=new Set([`inimigo:${inimigoId}`,`inimigo:${enemy?.inimigo_ref || inimigoId}`]);
    await salvarDemo({...demo,inimigos:(demo.inimigos || []).filter(item=>item.id!==inimigoId),tokens:(demo.tokens || []).filter(item=>!refs.has(item.ficha_id)),iniciativas:Object.fromEntries(Object.entries(demo.iniciativas || {}).filter(([key])=>!matches(key)))},campanhaId);
    return;
  }
  const {data:enemy,error:readError}=await supabase.from('inimigos_campanha').select('inimigo_ref').eq('id',inimigoId).eq('campanha_id',campanhaId).maybeSingle();
  if(readError)throw readError;
  const {data:turns,error:turnError}=await supabase.from('iniciativas_campanha').select('ficha_id').eq('campanha_id',campanhaId);
  if(turnError)throw turnError;
  const keys=(turns || []).map(item=>item.ficha_id).filter(matches);
  if(keys.length){const {error}=await supabase.from('iniciativas_campanha').delete().eq('campanha_id',campanhaId).in('ficha_id',keys);if(error)throw error;}
  const {error:tokenError}=await supabase.from('tokens_mapa').delete().eq('campanha_id',campanhaId).in('ficha_id',[`inimigo:${inimigoId}`,`inimigo:${enemy?.inimigo_ref || inimigoId}`]);
  if(tokenError)throw tokenError;
  const {error}=await supabase.from('inimigos_campanha').delete().eq('id',inimigoId).eq('campanha_id',campanhaId);
  if(error)throw error;
};

export const atualizarInimigoCampanha = async (campanhaId, inimigo) => {
  const { id, campanha_id, inimigo_ref, criado_em, dados, ...conteudo } = inimigo || {};
  const novosDados = {
    ...(dados || {}),
    ...conteudo,
    id: inimigo_ref || dados?.id || conteudo.fichaId,
  };
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const demo = await carregarDemo(campanhaId);
    const atualizado = { ...inimigo, dados: novosDados };
    await salvarDemo({
      ...demo,
      inimigos: (demo.inimigos || []).map((item) => item.id === id ? atualizado : item),
    }, campanhaId);
    return atualizado;
  }
  const { data, error } = await supabase
    .from("inimigos_campanha")
    .update({ nome: conteudo.nome || "Inimigo", dados: novosDados })
    .eq("id", id)
    .eq("campanha_id", campanhaId)
    .select()
    .single();
  if (error) throw error;
  return { ...(data.dados || {}), ...data };
};

let campanhaListenerId = 0;

export const ouvirCampanha = (campanhaId, aoMudar) => {
  if (!supabaseConfigurado || campanhaId === "demo" || String(campanhaId).startsWith("demo-")) {
    const chave = chaveDemo(campanhaId);
    const aoAlterarStorage = (event) => { if (event.key === chave || event.key === chave + ':revision' || event.key?.startsWith('darkness_token_sync:')) aoMudar(event); };
    const aoAlterarLocal = (event) => { if (event.detail?.campanhaId === campanhaId) aoMudar(event); };
    window.addEventListener("storage", aoAlterarStorage);
    window.addEventListener("darkness:campanha-demo", aoAlterarLocal);
    const stopTokens=listenLocalTokens(campanhaId,aoMudar);
    const stopCampaign=listenLocalCampaign(chave,aoMudar);
    return () => {
      window.removeEventListener("storage", aoAlterarStorage);
      window.removeEventListener("darkness:campanha-demo", aoAlterarLocal);
      stopTokens();
      stopCampaign();
    };
  }
  const canal = supabase
    // The 3D stage and embedded session tools subscribe independently.
    .channel(`mesa:${campanhaId}:${++campanhaListenerId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "campanhas", filter: `id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "tokens_mapa", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "cenas", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "membros_campanha", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "inimigos_campanha", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "iniciativas_campanha", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "*", schema: "public", table: "documentos_investigacao", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "rolagens", filter: `campanha_id=eq.${campanhaId}` }, aoMudar)
    .subscribe();
  return () => {
    supabase.removeChannel(canal);
  };
};

const token3DQueues = new Map();
export const obterEstadoToken3D = (token, mapaId) => token?.posicoes?.[chaveEstadoTokenMapa(`tabletop3d:${mapaId || 'default'}`)] || null;
export const salvarEstadoToken3D = (tokenId, mapaId, patch) => {
  const key=tokenId+":"+(mapaId || "default");
  let queue=token3DQueues.get(key);
  if(!queue) {queue={pending:null,waiters:[],running:false};token3DQueues.set(key,queue);}
  queue.pending={...(queue.pending || {}),...patch};
  const result=new Promise((resolve,reject) => queue.waiters.push({resolve,reject}));
  if(!queue.running) {
    queue.running=true;
    (async () => {
      while(queue.pending) {
        const latest=queue.pending;
        const waiters=queue.waiters.splice(0);
        queue.pending=null;
        try {
          const saved=await atualizarEstadoTokenMapa(tokenId,"tabletop3d:"+(mapaId || "default"),latest);
          waiters.forEach(waiter => waiter.resolve(saved));
        } catch(error) {waiters.forEach(waiter => waiter.reject(error));}
      }
      token3DQueues.delete(key);
    })();
  }
  return result;
};
export const salvarTokenCustom3D = async (campanhaId, mapaId, token, origin) => {
  const fichaId=`custom3d:${token.id}`;
  const member=await vincularFicha(campanhaId,fichaId,{nome:token.name});
  let shared;
  if(!supabaseConfigurado || String(campanhaId).startsWith('demo')) {
    shared=((await carregarDemo(campanhaId)).tokens || []).find(item => item.ficha_id===fichaId);
  } else {
    const {data,error}=await supabase.from('tokens_mapa').select('*').eq('campanha_id',campanhaId).eq('ficha_id',member.ficha_id).single();
    if(error) throw error;
    shared=data;
  }
  if(!shared) throw new Error('Não foi possível sincronizar o token importado.');
  return salvarEstadoToken3D(shared.id,mapaId,{...token,origin,revision:Date.now()});
};
