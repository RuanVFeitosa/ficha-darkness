// Campanha sintética. Não reutiliza o código nem o armazenamento da demo antiga.
const props = [
  ['shelf', -3.7, -2.6], ['shelf', -2.5, -2.6], ['shelf', -1.3, -2.6],
  ['shelf', 2.5, -2.6], ['shelf', 3.7, -2.6],
  ['table', -2.5, -0.4], ['table', 2.8, -0.4],
  ['crate', -4, 1.9], ['crate', -3.15, 1.9], ['crate', -4, 1], ['crate', 4, 1.9],
  ['wall', -4.45, -1.7, Math.PI / 2], ['wall', 4.45, -1.7, Math.PI / 2],
];

export const demoCampaign = {
  id: 'unified-demo-01',
  nome: 'O último arquivo',
  cenaAtivaId: 'archive',
  midiaAtivaId: 'plan',
  modo: 'mapa',
  cenas: [
    { id: 'archive', nome: 'Arquivo central', mapasBatalha: [
      { id: 'plan', nome: 'Arquivo central', url: '/tabletop/arquivo.svg', larguraGrade: 16, alturaGrade: 10 },
    ] },
    { id: 'basement', nome: 'Depósito', mapasBatalha: [
      { id: 'cellar', nome: 'Depósito', origem: 'tabletop3d', mapa3dId: 'storage',
        isometric: { width: 1200, height: 800, origin: [600, 455], scale: 65, floor: 0 } },
    ] },
  ],
  mapas3D: [{
    id: 'storage', nome: 'Depósito',
    assets: props.map(([kind, x, z, rotation = 0], index) => ({
      instanceId: 'prop-' + index, x, z, rotation, asset: { kind },
    })),
  }],
  tokens: [
    { id: 'm', ficha_id: 'marcos', nome: 'Marcos', color: '#eac487', posicoes: {
      'archive:plan': { x: 40.625, y: 55 }, '__estado:tabletop3d:storage': { x: -1, z: 1 },
    } },
    { id: 'h', ficha_id: 'helena', nome: 'Helena', color: '#7ec9c3', posicoes: {
      'archive:plan': { x: 59.375, y: 55 }, '__estado:tabletop3d:storage': { x: 1, z: 1 },
    } },
  ],
  membros: [
    { ficha_id: 'marcos', nome: 'Marcos', papel: 'jogador' },
    { ficha_id: 'helena', nome: 'Helena', papel: 'jogador' },
  ],
  iniciativas: { marcos: 17, helena: 12 },
};
