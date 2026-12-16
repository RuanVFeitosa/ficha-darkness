import catalogo from './habilidadesDarknessAdaptadas.json';
import { OFENSIVAS_CONSOLIDADAS, ofensivaConsolidada } from './ofensivasConsolidadas';
import { publicarHabilidade } from './regrasHabilidades';

export const CLASSES_HABILIDADES_DARKNESS = ['Ofensiva', 'Resistência', 'Percepção', 'Apoio'];

// As origens mescladas conservam os IDs antigos, mas seguem o efeito vigente da fusão.
export const HABILIDADES_DARKNESS_ORIGINAIS = catalogo.map(entry => {
  const target = ofensivaConsolidada(entry.id);
  if (!target) return publicarHabilidade(entry);
  const { method, levels, action, limit, hope } = target;
  return publicarHabilidade({ ...entry, method, levels, action, limit, hope });
});

export const HABILIDADES_DARKNESS_ADAPTADAS = [
  ...HABILIDADES_DARKNESS_ORIGINAIS.filter(entry => !ofensivaConsolidada(entry.id)),
  ...OFENSIVAS_CONSOLIDADAS,
];
