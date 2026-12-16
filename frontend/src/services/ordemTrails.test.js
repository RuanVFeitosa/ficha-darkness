import { baseTrails, chooseTrail, horrorTrails, syncHorrorTrail, trailPowersFor } from './ordemTrails';
import { newOrdemSheet } from './ordemSheet';

const options = Object.entries(horrorTrails).flatMap(([classe, names]) => names.map(name => [classe, name]));

test.each(options)('%s • %s concede apenas os marcos alcançados', (classe, name) => {
  const agent = { ...newOrdemSheet(), classe, trilha: name };
  expect(baseTrails(classe)).toHaveLength(5);
  const entries = trailPowersFor(agent);
  expect(entries.map(entry => entry.nex)).toEqual([10, 40, 65, 99]);
  expect(new Set(entries.map(entry => entry.catalogId)).size).toBe(4);
  expect(entries.every(entry => entry.detail && entry.name)).toBe(true);
  for (const nex of [5, 10, 35, 40, 60, 65, 95, 99]) {
    const chosen = chooseTrail({ ...agent, nex }, { name });
    expect(chosen.abilities.map(entry => entry.nex)).toEqual([10, 40, 65, 99].filter(mark => mark <= nex));
  }
});

test('respeita a progressão por nível e não restaura habilidades removidas', () => {
  const sheet = { ...newOrdemSheet(), classe: 'Especialista', trilha: 'Muambeiro', nex: 99,
    horrorRules: { experience: true }, level: 8 };
  const first = syncHorrorTrail(sheet);
  expect(first.abilities.map(item => item.nex)).toEqual([10, 40]);
  const next = syncHorrorTrail({ ...first, level: 20, abilities: first.abilities.slice(1) });
  expect(next.abilities.map(item => item.nex)).toEqual([40, 65, 99]);
  expect(syncHorrorTrail(next)).toBe(next);
});
