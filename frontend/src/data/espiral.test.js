import { creationWarnings, freshSheet, integrityMax, normalizarFichaEspiral, resolveRoll } from './espiral';

test('usa a tabela de criação escolhida, do d4 ao d12', () => {
  expect([1, 2, 3, 4, 5].map(stage => integrityMax(stage, 'creation'))).toEqual([30, 35, 40, 45, 50]);
  expect(freshSheet().integrity).toBe(35);
});

test('criação considera custo acumulado e separa resistências', () => {
  const sheet = freshSheet();
  sheet.attributes = { pulso: 4, razao: 4, sentido: 2, voz: 2 };
  sheet.resources.Armas = 3;
  sheet.resources.Pontaria = 2;
  sheet.resources.Medicina = 1;
  sheet.resources['Controle Mental'] = 3;
  expect(creationWarnings(sheet)).toEqual({ spent: 6, resourceSpent: 10, messages: [] });
  sheet.resources.Armas = 4;
  expect(creationWarnings(sheet).messages).toContain('Grau IV é reservado à progressão.');
});

test.each([[-3, 'Falha grave'], [-2, 'Falha'], [-1, 'Falha'], [0, 'Sucesso com consequência'], [1, 'Sucesso'], [2, 'Sucesso'], [3, 'Sucesso excepcional']])('margem %s resolve corretamente', (margin, outcome) => {
  expect(resolveRoll([5], [], 8, 5 - margin).outcome).toBe(outcome);
});

test('pressão pode vencer a reserva e causar ruptura independentemente do sucesso', () => {
  const result = resolveRoll([2, 3], [1, 1, 1, 6], 8, 3);
  expect(result).toMatchObject({ best: 6, margin: 3, outcome: 'Sucesso excepcional', stress: 'Ruptura', mastery: false });
});

test('domínio não converte falha em sucesso', () => {
  expect(resolveRoll([4, 4], [], 4, 6)).toMatchObject({ mastery: true, outcome: 'Falha' });
});

test('migra graus antigos do Darkness e preserva reservas configuradas ou gastas', () => {
  const current = { domain: 'Espelhamento', domainMax: 4, domainRemaining: 0 };
  const sheet = {
    ...freshSheet(),
    ruleset: 'protocolo-darkness-v1',
    resources: { Armas: 2, Pontaria: 4, Subterfúgio: 3, Tecnologia: 2, Dissimulação: 1, Investigação: 4 },
    oppositionSkills: { Investigação: current, Medicina: { domainMax: 0 } },
  };
  const normalized = normalizarFichaEspiral(sheet);
  expect(normalized.oppositionSkills).toMatchObject({
    Combate: { domainMax: 4, domainRemaining: 4, impulseMax: 4, impulseRemaining: 4, impulseSides: 4 },
    Furtividade: { domainMax: 3, impulseMax: 3 },
    Técnica: { domainMax: 2, impulseMax: 2 },
    Manipulação: { domainMax: 1, impulseMax: 1 },
  });
  expect(normalized.oppositionSkills.Investigação).toBe(current);
  normalized.oppositionSkills.Combate.impulseRemaining = 0;
  expect(normalizarFichaEspiral(normalized).oppositionSkills.Combate.impulseRemaining).toBe(0);
  expect(normalizarFichaEspiral({ ...sheet, ruleset: undefined, oppositionSkills: undefined }).oppositionSkills).toBeUndefined();
});
