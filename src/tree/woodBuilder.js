import * as THREE from 'three';
import { buildWood } from './bark.js';

function unpack({ attributes, index, shell, barkHeight }) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(attributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize));
  }
  if (index) geometry.setIndex(new THREE.BufferAttribute(index.array, index.itemSize));
  geometry.computeBoundingBox();
  let voxelMesh = null;
  if (shell) {
    const { size, color, roughness, matrices } = shell;
    voxelMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({ color, roughness }),
      matrices.array.length / 16,
    );
    voxelMesh.name = 'voxel-preview';
    voxelMesh.visible = false;
    voxelMesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices.array, matrices.itemSize);
  }
  return { geometry, voxelMesh, barkHeight };
}

// Only the studio uses this worker. Thumbnail builds remain independent and
// cannot cancel an edit or transfer buffers already in use by the renderer.
let worker;
let pending;
let available = typeof Worker !== 'undefined';

export function cancelWood() {
  if (!pending) return;
  worker.terminate();
  worker = null;
  pending.reject(new DOMException('Superseded build', 'AbortError'));
  pending = null;
}

export async function detailedWood(params, skeleton) {
  if (!available) return buildWood(params, skeleton);
  cancelWood();
  try {
    worker ??= new Worker(new URL('./wood.worker.js', import.meta.url), { type: 'module' });
    const result = await new Promise((resolve, reject) => {
      pending = { reject };
      worker.onmessage = ({ data }) => {
        pending = null;
        resolve(data);
      };
      worker.onerror = (event) => {
        pending = null;
        reject(new Error(event.message || 'Worker unavailable'));
      };
      worker.postMessage(params);
    });
    if (result.error) throw new Error(result.error);
    return unpack(result);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    worker?.terminate();
    worker = pending = null;
    available = false;
    console.warn('Background wood generation unavailable, using the local builder.', error);
    return buildWood(params, skeleton);
  }
}
