import { Rng } from '../rng.js';
import { createNoise } from '../noise.js';
import { buildSkeleton } from './skeleton.js';
import { buildWood } from './bark.js';

// Replaying the small skeleton avoids cloning Three vectors and curves across
// threads. Only the finished vertex buffers and diagnostic transforms cross back.
self.onmessage = async ({ data: params }) => {
  try {
    const skeleton = buildSkeleton(params, new Rng(params.seed).fork('skeleton'), createNoise(params.seed));
    const { geometry, voxelMesh, barkHeight } = await buildWood(params, skeleton);
    const buffers = new Set();
    const pack = ({ array, itemSize }) => {
      buffers.add(array.buffer);
      return { array, itemSize };
    };
    const attributes = {};
    for (const [name, attribute] of Object.entries(geometry.attributes)) attributes[name] = pack(attribute);
    const index = geometry.index && pack(geometry.index);
    const shell = voxelMesh && {
      size: voxelMesh.geometry.parameters.width,
      color: voxelMesh.material.color.getHex(),
      roughness: voxelMesh.material.roughness,
      matrices: pack(voxelMesh.instanceMatrix),
    };
    self.postMessage({ attributes, index, shell, barkHeight }, [...buffers]);
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
