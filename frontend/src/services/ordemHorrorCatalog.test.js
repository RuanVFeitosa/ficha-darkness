import { powerCatalog } from './ordemPowerCatalog';
import { equipmentCatalog } from './ordemEquipment';
import { rituals } from './ordemSheet';
import { ritualRolls } from './ordemRitualDice';

const horror = item => item.source === 'Sobrevivendo ao Horror';

test('catálogo do suplemento identifica os grupos e mantém IDs estáveis', () => {
  const powers = powerCatalog.filter(horror);
  expect(new Set(powers.map(p => p.catalogId)).size).toBe(powers.length);
  expect(powers.filter(p => p.category === 'Origens')).toHaveLength(20);
  expect(powers.filter(p => p.category === 'Sobrevivente')).toHaveLength(9);
  expect(powers.filter(p => p.nex === 15)).toHaveLength(31);
  expect(powers.filter(p => p.category === 'Poderes gerais')).toHaveLength(34);
  expect(powers.filter(p => p.category === 'Poderes paranormais')).toHaveLength(8);
  expect(powers.every(p => p.detail && p.name && p.group)).toBe(true);
});

test('rituais têm nomes únicos, versões e dados de dano compatíveis', () => {
  const list = rituals.filter(horror);
  expect(list).toHaveLength(16);
  for (const entry of list) {
    expect(rituals.filter(r => r.name === entry.name)).toHaveLength(1);
    expect(entry.fields.length).toBeGreaterThanOrEqual(4);
    expect(entry.paragraphs[0]).toBeTruthy();
  }
  expect(ritualRolls('Esfolar', 2)[0].expression).toBe('10d4+10');
  expect(ritualRolls('Desfazer Sinapses', 1)[0].expression).toBe('3d6+3');
});

test('itens têm carga e categoria e não colidem com chaves do livro base', () => {
  const items = equipmentCatalog.filter(horror);
  expect(items).toHaveLength(74);
  for (const item of items) {
    expect(equipmentCatalog.filter(entry => entry.name === item.name)).toHaveLength(1);
    expect(item.spaces).toBeGreaterThan(0);
    expect(item.category).toMatch(/^(0|I|II|III|IV)$/);
  }
});
