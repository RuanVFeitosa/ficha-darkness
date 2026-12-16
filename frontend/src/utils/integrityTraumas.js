export const TRAUMA_REGIONS = ['Cabeça', 'Torso', 'Braço direito', 'Braço esquerdo', 'Perna direita', 'Perna esquerda'];
export const TRAUMA_LIMIT = 5;
export const PHYSICAL_CONDITIONS = {
  Fratura: 'Compromete a utilização da região afetada.',
  Hemorragia: 'Pode causar perda progressiva de Integridade.',
  Concussão: 'Pode causar Tensão em atividades cognitivas.',
  Luxação: 'Restringe determinados movimentos.',
  'Ferimento profundo': 'Exige tratamento adequado.',
  'Visão comprometida': 'Pode causar Tensão em atividades que dependem da visão.',
  Amputação: 'Perda permanente da funcionalidade de um membro.',
  Queimadura: 'Compromete atividades que dependem da região afetada.',
  Perfuração: 'Pode provocar hemorragia ou outras complicações.',
};

export function traumaCount(sheet, region) {
  return Math.min(TRAUMA_LIMIT, Math.max(0, Math.floor(Number(sheet.traumas?.[region]) || 0)));
}

export function traumaState(count) {
  if (count === 0) return 'Intacta';
  if (count < 3) return 'Ferida';
  return count < TRAUMA_LIMIT ? 'Comprometida' : 'Incapacitada';
}

export function isIntegrityCritical(sheet) {
  return Number(sheet.integrity) <= 0 || ['Cabeça', 'Torso'].some(region => traumaCount(sheet, region) === TRAUMA_LIMIT);
}

export function migrateTraumas(sheet) {
  if (sheet.traumas != null) return sheet;
  const traumas = {};
  const physicalConditions = [...(sheet.physicalConditions || [])];
  for (const [index, injury] of (sheet.injuries || []).entries()) {
    if (!TRAUMA_REGIONS.includes(injury.region)) continue;
    traumas[injury.region] = Math.min(TRAUMA_LIMIT, (traumas[injury.region] || 0) + 1);
    if (injury.bleeding) {
      physicalConditions.push({ id: 'legacy-bleeding-' + index, region: injury.region, name: 'Hemorragia', note: injury.note || '' });
    }
  }
  return { ...sheet, traumas, physicalConditions };
}

