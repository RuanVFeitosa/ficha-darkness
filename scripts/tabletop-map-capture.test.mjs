import * as THREE from 'three';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collect } from '../frontend/src/tabletop/captureGeometry.js';

test('a caixa da captura respeita o GLB já transformado e exclui outros objetos', () => {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  group.userData.tabletopInstanceId = 'floor';
  group.position.set(8, 4, 2);
  group.scale.setScalar(2);
  group.rotation.y = Math.PI / 2;
  const part = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4));
  group.add(part);
  scene.add(group, new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60)));
  const map = { assets: [{ instanceId: 'floor', asset: { fileUrl: 'floor.glb' } }] };
  const copy = collect(scene, map);
  assert.equal(copy.children.length, 1);
  assert.equal(copy.children[0].geometry, part.geometry);
  assert.equal(part.parent, group);
  const bounds = new THREE.Box3().setFromObject(copy);
  assert.ok(bounds.min.distanceTo(new THREE.Vector3(4, 3, 0)) < 1e-6);
  assert.ok(bounds.max.distanceTo(new THREE.Vector3(12, 5, 4)) < 1e-6);
  part.userData.mapCollisionPending = true;
  assert.throws(() => collect(scene, map), /carregando/);
});
