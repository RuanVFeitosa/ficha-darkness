import React, { useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PlacedAssets } from '../../components/tabletop/MapEditor3D';
import TabletopResolutionLimit from '../../components/tabletop/TabletopResolutionLimit';
import { createTabletopRenderer } from '../../utils/tabletopRenderer';

const lines = [];
for (let x = -5; x <= 5; x++) lines.push(x, 0, -3, x, 0, 3);
for (let z = -3; z <= 3; z++) lines.push(-5, 0, z, 5, 0, z);
const grid = new Float32Array(lines);

function CameraControls() {
  const { camera, gl, invalidate, size } = useThree();
  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.maxPolarAngle = Math.PI * 0.44;
    orbit.minDistance = 4;
    orbit.maxDistance = 30;
    orbit.enablePan = false;
    orbit.addEventListener('change', invalidate);
    orbit.update();
    invalidate();
    return () => {
      orbit.removeEventListener('change', invalidate);
      orbit.dispose();
    };
  }, [camera, gl, invalidate]);
  useEffect(() => {
    camera.zoom = Math.min(1, size.width / Math.max(size.height, 1) * 0.85);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

export default function ModelStage({ model, tokens, selected, onSelect, onMove }) {
  return <Canvas frameloop="demand" dpr={1} camera={{ position: [5, 10, 11], fov: 42 }}
    gl={parameters => createTabletopRenderer(parameters, WebGLRenderer)}
    fallback={<p>WebGL indisponível. Volte ao mapa 2D.</p>}>
    <TabletopResolutionLimit />
    <CameraControls />
    <color attach="background" args={['#101416']} />
    <hemisphereLight intensity={1.25} color="#e7eef5" groundColor="#706561" />
    <directionalLight intensity={2.1} position={[5, 7, 5]} color="#ffe3b9" />
    <pointLight position={[-3, 2, 0]} intensity={13} color="#ffbb77" />
    <mesh position={[0, -0.12, 0]}>
      <boxGeometry args={[10.1, 0.2, 6.1]} /><meshStandardMaterial color="#3c4141" />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} onClick={event => {
      if (event.delta > 5 || event.button !== 0) return;
      onMove({ x: event.point.x, y: 0, z: event.point.z });
    }}>
      <planeGeometry args={[10, 6]} /><meshStandardMaterial color="#545953" />
    </mesh>
    <lineSegments position={[0, 0.002, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[grid, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#737771" />
    </lineSegments>
    <PlacedAssets items={model.assets} revealUV={false} />
    {tokens.map(token => <group key={token.key} position={[token.position.x, token.position.y, token.position.z]}
      onClick={event => { event.stopPropagation(); if (token.movable && event.delta <= 5) onSelect(token.tokenId); }}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.32, 0.37, 0.12, 32]} /><meshStandardMaterial color="#212525" />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.12, 0.24, 0.54, 24]} /><meshStandardMaterial color={token.color} />
      </mesh>
      <mesh position={[0, 0.76, 0]}>
        <sphereGeometry args={[0.18, 20, 16]} /><meshStandardMaterial color={token.color} />
      </mesh>
      {selected === token.tokenId && <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.47, 48]} /><meshBasicMaterial color={token.color} />
      </mesh>}
    </group>)}
  </Canvas>;
}
