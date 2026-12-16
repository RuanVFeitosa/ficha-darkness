import base from './habilidadesBase.json';
import { CLASSES_HABILIDADES_DARKNESS, HABILIDADES_DARKNESS_ADAPTADAS } from './habilidadesDarkness';
import { publicarHabilidade } from './regrasHabilidades';

export const CATALOGO_HABILIDADES = [...base.map(publicarHabilidade), ...HABILIDADES_DARKNESS_ADAPTADAS];

// Preserva os formatos usados por criação, ficha, evolução, builds e concessão do mestre.
export const HABILIDADES_ESPIRAL = Object.fromEntries(CLASSES_HABILIDADES_DARKNESS.map(category => [
  category,
  CATALOGO_HABILIDADES.filter(entry => entry.category === category)
    .map(({ name, action, detail }) => [name, action, detail]),
]));
export const APRIMORAMENTOS_HABILIDADES_ESPIRAL = Object.fromEntries(
  CATALOGO_HABILIDADES.map(({ name, levels }) => [name, levels])
);
export const CUSTOS_ESPERANCA_HABILIDADES = Object.fromEntries(
  CATALOGO_HABILIDADES.map(({ name, hope }) => [name, hope])
);

export function niveisHabilidade(ability) {
  if (ability.customized && ability.levels) return ability.levels;
  return APRIMORAMENTOS_HABILIDADES_ESPIRAL[ability.name] || ability.levels;
}
