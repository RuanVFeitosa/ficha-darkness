import { buscarCampanhaPorCodigo, buscarTokensPorCodigo } from './mesaApi';
import { supabase } from './supabase';

jest.mock('./supabase', () => ({ supabaseConfigurado: true, supabase: { from: jest.fn() } }));
jest.mock('./mediaStorage', () => ({ mediaStorage: {} }));

const active = { cena_ativa_id: 's', midia_ativa_id: 'm' };
const tokens = [
  { id: 'old', ficha_id: 'npc', atualizado_em: '2026-01-01' },
  { id: 'new', ficha_id: 'npc', atualizado_em: '2026-01-02', posicoes: {
    's:m': { x: 42, y: 50 },
    '__estado:s:m': { oculto: true },
    '__estado:tabletop3d:map': { x: 3, z: 2, elevation: 1 },
  } },
];

function simulateDatabase() {
  const tables = {
    campanhas: { id: 'c', ...active, mapas_3d: [{ name: 'A'.repeat(8192) }] },
    tokens_mapa: tokens,
  };
  supabase.from.mockImplementation(table => {
    const query = {
      data: tables[table] || [],
      select: jest.fn(columns => {
        if (columns === 'cena_ativa_id,midia_ativa_id,tokens_mapa(*)') {
          query.data = { ...active, tokens_mapa: tokens };
        }
        return query;
      }),
      order: () => query, limit: () => query, maybeSingle: () => query,
      eq: jest.fn(() => query),
    };
    return query;
  });
}

test('reconcilia o mesmo estado em uma consulta em vez de oito', async () => {
  simulateDatabase();
  const snapshot = await buscarCampanhaPorCodigo('ABC');
  expect(supabase.from).toHaveBeenCalledTimes(8);
  supabase.from.mockClear();
  const result = await buscarTokensPorCodigo(' abc ');
  expect(supabase.from).toHaveBeenCalledTimes(1);
  expect(supabase.from).toHaveBeenCalledWith('campanhas');
  const query = supabase.from.mock.results[0].value;
  expect(query.eq).toHaveBeenCalledWith('codigo', 'ABC');
  expect(query.select).toHaveBeenCalledWith('cena_ativa_id,midia_ativa_id,tokens_mapa(*)');
  expect(result).toEqual(snapshot.tokens);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ id: 'new', x: 42, y: 50, oculto: true, posicoes: tokens[1].posicoes });
});

test('relação indisponível usa a leitura legada, sem mascarar recusa de acesso', async () => {
  simulateDatabase();
  const fail = code => supabase.from.mockReturnValueOnce({
    select() { return this; }, eq() { return this; }, maybeSingle: () => ({ error: { code } }),
  });
  fail('PGRST200');
  expect(await buscarTokensPorCodigo('ABC')).toEqual((await buscarCampanhaPorCodigo('ABC')).tokens);
  supabase.from.mockClear();
  fail('42501');
  await expect(buscarTokensPorCodigo('ABC')).rejects.toMatchObject({ code: '42501' });
  expect(supabase.from).toHaveBeenCalledTimes(1);
});
