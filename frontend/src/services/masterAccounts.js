import { urlApi } from './personagemApi';

const SESSION_KEY = 'darkness:master:session';

async function accountRequest(path, options) {
  const token = sessionStorage.getItem(SESSION_KEY);
  const response = await fetch(urlApi(path), {
    ...options,
    cache: 'no-store',
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) sairMestre();
  if (!response.ok) throw new Error(payload.error || 'Serviço de contas indisponível.');
  return payload;
}

export async function creatureRequest(masterId, { cursor, method = 'GET', body } = {}) {
  const params = new URLSearchParams({ conta: masterId });
  if (cursor) params.set('cursor', cursor);
  try {
    const result = await accountRequest('/mestres/criaturas?' + params, {
      method, body: body && JSON.stringify(body),
    });
    if (method === 'GET' ? !Array.isArray(result.criaturas) : result.id !== body.id && !result.existente) {
      throw new Error('O servidor não confirmou a sincronização das criaturas.');
    }
    return result;
  } catch (error) {
    if (error instanceof TypeError) throw new Error('Sem conexão com o servidor. Tente novamente.');
    throw error;
  }
}

export async function entrarMestre(codigo) {
  const { usuario, token } = await accountRequest('/mestres/entrar', {
    method: 'POST',
    body: JSON.stringify({ codigo }),
  });
  sessionStorage.setItem(SESSION_KEY, token);
  return usuario;
}

export async function registrarMestre(nome, codigo) {
  const { usuario, token } = await accountRequest('/mestres/cadastro', {
    method: 'POST',
    body: JSON.stringify({ nome, codigo }),
  });
  sessionStorage.setItem(SESSION_KEY, token);
  return usuario;
}

const playerKey = mestreId => `darkness:mestre:jogador:${mestreId}`;
export const codigoJogadorDoMestre = mestreId => localStorage.getItem(playerKey(mestreId));
export const vincularJogadorAoMestre = (mestreId, codigo) => localStorage.setItem(playerKey(mestreId), codigo);
export const desvincularJogadorDoMestre = mestreId => localStorage.removeItem(playerKey(mestreId));

export async function sessaoMestre() {
  if (!sessionStorage.getItem(SESSION_KEY)) return null;
  return (await accountRequest('/mestres/sessao')).usuario;
}

export function sairMestre() {
  sessionStorage.removeItem(SESSION_KEY);
}

export const listarUsuarios = (grupo, pagina, signal) =>
  accountRequest(`/master/usuarios?${new URLSearchParams({ grupo, pagina })}`, { signal });

export const criarMesa3DRemota = async (nome, sistema, codigo) =>
  (await accountRequest('/master/campanhas-3d', { method: 'POST', body: JSON.stringify({ nome, sistema, codigo }) })).campanha;

export const criarMesa2DRemota = async (nome, sistema, codigo) =>
  (await accountRequest('/mestres/campanhas-2d', { method: 'POST', body: JSON.stringify({ nome, sistema, codigo }) })).campanha;

export const gerenciarLobby = payload =>
  accountRequest('/mestres/lobby', { method: 'POST', body: JSON.stringify(payload) });
