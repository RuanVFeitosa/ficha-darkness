import { createDemoRoom } from './demoRoom';
import { createSession } from './session';
import { sceneCatalog } from './sceneCatalog';

const campaign = {
  id: 'demo', cenaAtivaId: 'a', midiaAtivaId: 'floor', modo: 'mapa',
  cenas: [
    { id: 'a', mapasBatalha: [{ id: 'floor', url: '/map.png' }] },
    { id: 'b', mapasBatalha: [{ id: 'hall', mapa3dId: 'model' }] },
    { id: 'c', visualizarTodos: false, mapasBatalha: [{ id: 'secret', url: '/secret.png' }] },
  ],
  mapas3D: [{ id: 'model', spawnPoints: { tokens: { y: 2 } } }],
  tokens: [
    { id: 't', ficha_id: 'ana', posicoes: {
      'a:floor': { x: 50, y: 50 },
      '__estado:tabletop3d:model': { x: 1, z: 7, elevation: 2 },
      'c:secret': { x: 20, y: 80 },
    } },
    { id: 'npc', ficha_id: 'inimigo:npc', posicoes: {
      'a:floor': { x: 30, y: 30 }, '__estado:a:floor': { oculto: true },
      '__estado:tabletop3d:model': { x: 4, z: 2, audience: ['other'] },
    } },
  ],
};
const [a, b, secret] = sceneCatalog(campaign, { master: true }).map(scene => scene.entries[0].key);
const player = { sheetId: 'ana' };

test('o jogador não recebe a ordem privada, o turno oculto ou a iniciativa de uma cena restrita', async () => {
  const room = createDemoRoom({
    ...campaign, membros: [{ ficha_id: 'ana', nome: 'Ana' }],
    inimigos: [{ id: 'npc', nome: 'Secreto' }], iniciativas: { ana: 2, 'npc:npc': 9 },
  }, { campaignId: 'demo', revision: 1, generation: 0, mapKey: a, moves: [] });
  const gm = client(room.client({ master: true }));
  await gm.connect();
  const ana = room.client(player);
  await gm.turn('start', 'npc:npc');
  expect(gm.current().turn.chave).toBe('npc:npc');
  expect(ana.read().turn).toBeNull();
  expect(ana.read().initiative).toEqual([{ chave: 'ana', nome: 'Ana', valor: 2 }]);
  await gm.turn('next');
  expect(ana.read().turn).toEqual({ chave: 'ana', rodada: 1, estado: 'ativo' });
  await gm.activate(secret);
  expect(ana.read()).toMatchObject({ initiative: [], turn: null });
});

function client(transport) {
  const changed = jest.fn(), error = jest.fn();
  const session = createSession('demo', transport, changed, error);
  const current = () => changed.mock.calls.at(-1)[0];
  return { ...session, current, changed, error };
}

test('dois clientes alternam A → B → A, restauram posição e recusam movimento de geração anterior', async () => {
  const original = JSON.stringify(campaign);
  const room = createDemoRoom(campaign);
  const gm = client(room.client({ master: true }));
  const transport = room.client(player);
  const read = jest.spyOn(transport, 'read');
  const ana = client(transport);
  await Promise.all([gm.connect(), ana.connect()]);
  const start = ana.current();
  expect(start.instances).toHaveLength(1);
  const key = start.instances[0].key;
  const position = { x: 3, y: 0, z: 4 };
  await ana.move(key, position);
  expect(gm.current().instances[0].position).toEqual(position);
  expect(read).toHaveBeenCalledTimes(1);
  await gm.activate(b);
  expect(ana.current().instances).toHaveLength(1);
  expect(ana.current().instances[0].position).toEqual({ x: 1, y: 4, z: 7 });
  await gm.activate(a);
  expect(ana.current()).toMatchObject({ mapKey: a, generation: 2 });
  expect(ana.current().instances[0].position).toEqual(position);
  expect(() => transport.send({ ...start, revision: ana.current().revision, type: 'move', instanceKey: key, position }))
    .toThrow('stale-command');
  expect(JSON.stringify(campaign)).toBe(original);
});

test('jogador não ativa cenas, move NPC nem recebe dados secretos', async () => {
  const room = createDemoRoom(campaign);
  const gm = client(room.client({ master: true }));
  const ana = client(room.client(player));
  await gm.connect();
  await ana.connect();
  await expect(ana.activate(b)).rejects.toThrow('not-allowed');
  await expect(ana.move(gm.current().instances[1].key, { x: 1, y: 0, z: 1 })).rejects.toThrow('not-allowed');
  await expect(ana.move(ana.current().instances[0].key, { x: 32, y: 0, z: 1 })).rejects.toThrow('outside-map');
  await gm.activate(secret);
  expect(ana.current()).toMatchObject({ mapKey: null, instances: [] });
  expect(JSON.stringify(ana.changed.mock.calls)).not.toMatch(/secret|inimigo|npc/);
});

test('entrada tardia, perda de notificação, repetição e reconexão não duplicam assinaturas', async () => {
  const room = createDemoRoom(campaign);
  const gm = client(room.client({ master: true }));
  await gm.connect();
  await gm.activate(b);
  const transport = room.client(player);
  const queue = [];
  const unlisten = jest.fn();
  const subscribe = jest.fn(fn => {
    const stop = transport.subscribe(event => queue.push(() => fn(event)));
    return () => { unlisten(); stop(); };
  });
  const ana = client({ ...transport, subscribe });
  await Promise.all([ana.connect(), ana.connect()]);
  expect(subscribe).toHaveBeenCalledTimes(1);
  expect(ana.current().mapKey).toBe(b);
  await gm.activate(a);
  await gm.activate(b);
  queue[1]();
  await Promise.resolve();
  expect(ana.current().generation).toBe(3);
  queue[0]();
  queue[1]();
  expect(ana.changed).toHaveBeenCalledTimes(2);
  ana.disconnect();
  await gm.activate(a);
  expect(unlisten).toHaveBeenCalledTimes(1);
  await ana.connect();
  expect(ana.current().mapKey).toBe(a);
  queue[0]();
  expect(ana.changed).toHaveBeenCalledTimes(3);
});

test('resposta pendente após desconexão não substitui o estado da nova conexão', async () => {
  const room = createDemoRoom(campaign);
  const transport = room.client(player);
  const old = transport.read();
  let finish;
  const read = jest.fn(transport.read).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const ana = client({ ...transport, read });
  const pending = ana.connect();
  ana.disconnect();
  const gm = client(room.client({ master: true }));
  await gm.connect();
  await gm.activate(b);
  await ana.connect();
  finish(old);
  await pending;
  expect(ana.changed).toHaveBeenCalledTimes(1);
  expect(ana.current().mapKey).toBe(b);
});

test('uma troca durante a carga inicial força leitura atualizada e ignora outra campanha', async () => {
  const room = createDemoRoom(campaign);
  const gm = client(room.client({ master: true }));
  await gm.connect();
  const transport = room.client(player);
  const old = transport.read();
  let finish, receive;
  const read = jest.fn(transport.read).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const ana = client({ ...transport, read, subscribe: fn => {
    receive = fn;
    return transport.subscribe(fn);
  } });
  const loading = ana.connect();
  await gm.activate(b);
  finish(old);
  await loading;
  expect(ana.changed).toHaveBeenCalledTimes(1);
  expect(ana.current().mapKey).toBe(b);
  expect(read).toHaveBeenCalledTimes(2);
  receive({ campaignId: 'other', revision: 999 });
  expect(read).toHaveBeenCalledTimes(2);
});
