import { IDBFactory } from 'fake-indexeddb';
import { setImmediate } from 'timers';
import { serialize, deserialize } from 'v8';
import { localDemoTransport } from './localDemoTransport';
import { demoCampaign } from './demoCampaign';
import { sceneCatalog } from './core/sceneCatalog';

beforeEach(() => {
  global.setImmediate = setImmediate;
  global.indexedDB = new IDBFactory();
  global.structuredClone = value => deserialize(serialize(value));
});

const make = (viewer = { master: true }) => localDemoTransport(demoCampaign, viewer);
const [first, second] = sceneCatalog(demoCampaign).map(scene => scene.entries[0].key);

test('a rodada avança uma única vez e persiste entre mapas e conexões', async () => {
  const gm = make();
  const player = make({ sheetId: 'marcos' });
  const send = async command => gm.send({ ...await gm.read(), ...command });
  const edit = { type: 'initiative', target: 'helena', value: 20 };
  const start = { type: 'turn', action: 'start', target: 'helena' };
  for (const command of [edit, start]) {
    await expect(player.send({ ...await player.read(), ...command })).rejects.toThrow('not-allowed');
  }
  for (const value of [-1, 1.2, NaN, '5']) {
    await expect(send({ ...edit, value })).rejects.toThrow('invalid-initiative');
  }
  await expect(send({ ...edit, target: 'ausente' })).rejects.toThrow('invalid-initiative');
  await expect(send({ type: 'turn', action: 'next' })).rejects.toThrow('no-turn');
  expect((await gm.read()).revision).toBe(0);
  await send(edit);
  await send(start);
  await send({ type: 'turn', action: 'end' });
  expect((await player.read()).turn.estado).toBe('encerrado');
  await send({ type: 'turn', action: 'next' });
  await send({ type: 'activate', target: second });
  const state = await player.read();
  expect(state.turn).toEqual({ chave: 'marcos', rodada: 1, estado: 'ativo' });
  await player.send({ ...state, type: 'move', instanceKey: state.instances[0].key, position: { x: 1, y: 0, z: 1 } });
  const next = { ...await gm.read(), type: 'turn', action: 'next' };
  const results = await Promise.allSettled([gm.send(next), make().send(next)]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.find(r => r.status === 'rejected').reason.message).toBe('stale-command');
  expect((await make().read()).turn).toEqual({ chave: 'helena', rodada: 2, estado: 'ativo' });
  await send({ type: 'turn', action: 'finish' });
  const final = await make().read();
  expect(final.turn).toBeNull();
  expect(final.initiative[0]).toEqual({ chave: 'helena', nome: 'Helena', valor: 20 });
});

test('troca e movimento sobrevivem a uma nova conexão sem gravar no catálogo', async () => {
  const original = JSON.stringify(demoCampaign);
  const gm = make();
  const initial = await gm.read();
  expect(initial.mapKey).toBe(first);
  await gm.send({ ...initial, type: 'activate', target: second });
  const player = make({ sheetId: 'marcos' });
  const hall = await player.read();
  const position = { x: 1, y: 0, z: 2 };
  await player.send({ ...hall, type: 'move', instanceKey: hall.instances[0].key, position });
  const reload = await make().read();
  expect(reload).toMatchObject({ revision: 2, generation: 1, mapKey: second });
  expect(reload.instances[0].position).toEqual(position);
  expect(JSON.stringify(demoCampaign)).toBe(original);
});

test('duas gravações concorrentes para a mesma revisão admitem somente uma', async () => {
  const request = { ...await make().read(), type: 'activate', target: second };
  const results = await Promise.allSettled([make().send(request), make().send(request)]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.find(r => r.status === 'rejected').reason.message).toBe('stale-command');
  expect(await make().read()).toMatchObject({ revision: 1, generation: 1 });
});
