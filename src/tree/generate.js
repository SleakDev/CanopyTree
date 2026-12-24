import * as THREE from 'three';
import { Rng } from '../rng.js';
import { createNoise } from '../noise.js';
import { buildSkeleton } from './skeleton.js';
import { buildWood, createBarkMesh } from './bark.js';
import { createFoliage } from './foliage.js';
import { addFlowers } from './flowers.js';
import { seasonProfile, seasonLeaves, createSnow, createCanopySnow } from './seasons.js';

export async function generateTree(params, { woodBuilder = buildWood, draft = false } = {}) {
  const startedAt = performance.now();
  const rng = new Rng(params.seed);
  const noise = createNoise(params.seed);

  const skeleton = buildSkeleton(params, rng.fork('skeleton'), noise);
  const wood = await woodBuilder(params, skeleton, draft);
  const bark = createBarkMesh(params, wood);
  return assembleTree(params, skeleton, bark, startedAt, null, draft);
}

// Reparent retained meshes only during a synchronous swap. The previous group
// then owns just the resources that should be released by disposeTree.
export function refreshFoliage(params, previous) {
  return assembleTree(params, previous.skeleton, previous.bark, performance.now(), previous);
}

function assembleTree(params, skeleton, bark, startedAt, previous, draft = false) {
  const rng = new Rng(params.seed);
  const climate = seasonProfile(params);
  const leafParams = climate?.foliageParams ?? params;
  const coreGeometry = !skeleton.needles && (!climate || climate.keep >= 0.64)
    ? previous?.foliage.core?.mesh.geometry : null;
  const foliage = createFoliage(leafParams, skeleton, params.seed, bark, climate, coreGeometry, draft);
  if (climate) seasonLeaves(foliage, climate, rng.fork('season-loss'), skeleton);
  if (params.species === 'flowering') addFlowers(foliage, leafParams, rng.fork('flowers'));
  const snow = previous?.snow && previous.climate.snow === climate?.snow
    ? previous.snow : createSnow(bark, climate?.snow);
  if (climate?.snow && foliage.leafCount) {
    const cap = foliage.fronds
      ? createSnow(bark, climate.snow, foliage.fronds)
      : createCanopySnow(foliage, skeleton, climate.snow);
    if (cap) {
      foliage.canopySnow = cap;
      foliage.mesh.add(cap);
      foliage.vertices += cap.geometry.attributes.position.count;
      foliage.triangles += (cap.geometry.index?.count ?? cap.geometry.attributes.position.count) / 3;
    }
  }

  const group = new THREE.Group();
  group.name = `tree-${params.seed}`;
  group.add(bark.mesh, foliage.mesh);
  if (snow) group.add(snow);
  if (foliage.core) group.add(foliage.core.mesh);
  if (bark.voxelMesh) group.add(bark.voxelMesh);

  const bounds = new THREE.Box3().setFromObject(group);
  const barkTriangles = bark.mesh.geometry.index ? bark.mesh.geometry.index.count / 3 : bark.mesh.geometry.attributes.position.count / 3;
  const core = foliage.core?.mesh.geometry;
  const coreTriangles = (core?.index?.count ?? core?.attributes.position.count ?? 0) / 3;

  return {
    group,
    bounds,
    bark,
    climate,
    snow,
    foliage,
    skeleton,
    windUniforms: [...foliage.uniforms, bark.wind],
    stats: {
      leaves: foliage.leafCount,
      blossoms: foliage.blooms?.count ?? 0,
      snow: Boolean(snow),
      foliageLabel: foliage.foliageLabel ?? 'leaves',
      rosettes: foliage.rosetteCount,
      branches: skeleton.branches.length + 1,
      vertices: bark.mesh.geometry.attributes.position.count + foliage.vertices + (core?.attributes.position.count ?? 0)
        + (snow?.geometry.attributes.position.count ?? 0),
      triangles: Math.round(barkTriangles + foliage.triangles + coreTriangles + (snow?.geometry.index.count ?? 0) / 3),
      ms: performance.now() - startedAt,
    },
  };
}

/**
 * Release every GPU resource owned by a generated tree.
 * Called on each rebuild; forgetting this leaks textures and buffers quickly.
 */
export function disposeTree(tree, retained = new Set()) {
  if (!tree) return;
  const textures = new Set();
  const materials = new Set();

  // Preview modes can detach maps from the live material. Their original
  // textures still need releasing, or gray/wireframe mode would leak them.
  if (Array.isArray(tree.viewOriginals)) {
    for (const record of tree.viewOriginals) {
      for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
        if (record[key]) textures.add(record[key]);
      }
    }
  }

  tree.group.traverse((object) => {
    if (object.isInstancedMesh) object.dispose?.();
    if (object.geometry && !retained.has(object.geometry)) object.geometry.dispose();
    const material = object.material;
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const item of list) {
      materials.add(item);
      for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
        if (item[key]) textures.add(item[key]);
      }
    }
  });

  for (const texture of textures) if (!retained.has(texture)) texture.dispose();
  for (const material of materials) material.dispose();
  tree.group.clear();
  tree.windUniforms = [];
}
