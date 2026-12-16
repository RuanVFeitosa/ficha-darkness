import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { collect } from './captureGeometry';
import { frameMap, onFloor } from './core/mapProjection';

function encode(pixels, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Memória insuficiente para a imagem.');
  const image = ctx.createImageData(width, height);
  const stride = width * 4;
  for (let row = 0; row < height; row++) {
    const start = (height - row - 1) * stride;
    image.data.set(pixels.subarray(start, start + stride), row * stride);
  }
  ctx.putImageData(image, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else canvas.toBlob(png => png ? resolve(png) : reject(new Error('Falha ao exportar a imagem.')), 'image/png');
  }, 'image/webp', 0.9));
}

async function capture(gl, world, map, { mode, size, floor, cut }) {
  const context = gl.getContext();
  if (context.isContextLost() || size > Math.min(gl.capabilities.maxTextureSize, context.getParameter(context.MAX_RENDERBUFFER_SIZE))) {
    throw new Error('WebGL indisponível ou resolução acima do limite da GPU.');
  }
  const scene = collect(world, map);
  const box = new THREE.Box3().setFromObject(scene);
  const view = frameMap({ min: box.min.toArray(), max: box.max.toArray() }, mode, size, floor, cut);
  const { width, height, scale } = view;
  const unit = mode === 'iso' ? Math.SQRT1_2 / scale : 1 / scale;
  const center = onFloor(view, width / 2, height / 2);
  const target = new THREE.Vector3(center.x, center.y, center.z);
  const distance = target.distanceTo(box.getCenter(new THREE.Vector3())) + box.getSize(new THREE.Vector3()).length() + 1;
  const camera = new THREE.OrthographicCamera(-width * unit / 2, width * unit / 2, height * unit / 2, -height * unit / 2, 0.01, 2 * distance);
  if (mode === 'top') camera.up.set(0, 0, -1);
  camera.position.set(...(mode === 'iso' ? [1, 1, 1] : [0, 1, 0])).normalize().multiplyScalar(distance).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  view.matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray();
  scene.background = new THREE.Color('#14191c');
  const sun = new THREE.DirectionalLight(0xffebcd, 1.8);
  sun.position.set(3, 8, 5);
  scene.add(sun, new THREE.HemisphereLight(0xeef6ff, 0x9e8875, 1.7));
  const pixels = new Uint8Array(width * height * 4);
  const output = new THREE.WebGLRenderTarget(width, height, { colorSpace: THREE.SRGBColorSpace });
  const previous = gl.getRenderTarget(), planes = gl.clippingPlanes;
  try {
    gl.clippingPlanes = cut == null ? [] : [new THREE.Plane(new THREE.Vector3(0, -1, 0), cut)];
    gl.setRenderTarget(output);
    gl.render(scene, camera);
    gl.readRenderTargetPixels(output, 0, 0, width, height, pixels);
    if (context.isContextLost() || !pixels.some(Boolean)) throw new Error('Falha na captura. Tente uma resolução menor.');
  } finally {
    gl.setRenderTarget(previous);
    gl.clippingPlanes = planes;
    output.dispose();
  }
  return { view, blob: await encode(pixels, width, height) };
}

export default function MapCapture({ captureRef, map }) {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    captureRef.current = options => capture(gl, scene, map, options);
    return () => { captureRef.current = null; };
  }, [captureRef, gl, scene, map]);
  return null;
}
