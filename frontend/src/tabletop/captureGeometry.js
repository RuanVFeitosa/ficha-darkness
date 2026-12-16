import * as THREE from 'three';
import { publicAssets } from './core/mapProjection.js';

// O palco já aplicou as transformações do importador. Compartilhar as malhas
// estáticas evita analisar o GLB novamente e mantém intacta a cena interativa.
export function collect(scene, map) {
  const result = new THREE.Scene();
  const pending = new Set(publicAssets(map).map(item => item.instanceId));
  scene.updateMatrixWorld(true);
  scene.traverseVisible(root => {
    const id = root.userData.tabletopInstanceId;
    if (!pending.has(id)) return;
    let found = false;
    root.traverseVisible(child => {
      if (child.userData.mapCollisionPending) throw new Error('Modelo indisponível ou carregando. Aguarde e tente novamente.');
      if (!child.isMesh) return;
      if (child.isSkinnedMesh || child.isInstancedMesh) throw new Error('Esta captura aceita somente malhas estáticas comuns.');
      const mesh = new THREE.Mesh(child.geometry, child.material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(child.matrixWorld);
      result.add(mesh);
      found = true;
    });
    if (found) pending.delete(id);
  });
  if (pending.size || !result.children.length) throw new Error('Nenhum mapa público completo para capturar. Verifique o carregamento e as permissões.');
  // As matrizes foram copiadas sem decomposição. A caixa e o desenho devem
  // observar a mesma transformação, inclusive para modelos normalizados.
  result.updateMatrixWorld(true);
  return result;
}

