import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { prepareEncounterImages, readEncounterImage, portableEncounter } from './encounterImages.js';

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';

test('grava o binário uma vez por escopo, mesmo com importação simultânea', async () => {
  const draft = { profileImage: png, tabletopTokenImage: png };
  const [a, b] = await Promise.all([prepareEncounterImages(draft), prepareEncounterImages(draft)]);
  assert.deepEqual(a, b);
  assert.equal(a.profileImage, a.tabletopTokenImage);
  assert.match(a.profileImage, /^encounter-image:v1:png:[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(a).includes('base64'));
  assert.deepEqual(await prepareEncounterImages(a), a);
  const read = readEncounterImage(a.profileImage);
  assert.equal(read, readEncounterImage(a.profileImage));
  const blob = await read;
  assert.equal(blob.type, 'image/png');
  assert.equal(Buffer.from(await blob.arrayBuffer()).toString('base64'), png.split(',')[1]);
  await assert.rejects(readEncounterImage(a.profileImage, 'outra'), { name: 'MissingEncounterImage' });
  assert.equal(draft.profileImage, png);
});

test('preserva links, legado e imagem anterior ao rejeitar arquivo inválido', async () => {
  const old = { profileImage: png, tabletopTokenImage: '/token.png' };
  assert.deepEqual(await prepareEncounterImages(old, old), old);
  assert.deepEqual(await portableEncounter(old), old);
  for (const source of ['blob:temp', 'data:image/svg+xml;base64,QQ==', 'data:image/png;base64,!', 'data:image/png;base64,QQ==', 'data:image/png;base64,' + 'A'.repeat(3000000)]) {
    await assert.rejects(prepareEncounterImages({ profileImage: source }, old), { name: 'InvalidEncounterImage' });
  }
  assert.equal(old.profileImage, png);
});

test('o vínculo recupera somente as imagens do registro selecionado e bloqueia referências ausentes', async () => {
  const stored = await prepareEncounterImages({ profileImage: png });
  const original = globalThis.FileReader;
  let reads = 0;
  globalThis.FileReader = class {
    async readAsDataURL(blob) {
      reads++;
      this.result = 'data:' + blob.type + ';base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
      this.onload();
    }
  };
  try {
    const result = await portableEncounter({ ...stored, fotoPerfil: stored.profileImage });
    assert.equal(result.fotoPerfil, png);
    assert.equal(result.profileImage, png);
    assert.equal(reads, 1);
    await assert.rejects(portableEncounter({ profileImage: stored.profileImage + 'x' }), { name: 'MissingEncounterImage' });
  } finally {
    globalThis.FileReader = original;
  }
});
