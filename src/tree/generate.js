import * as THREE from 'three';
import { Rng } from '../rng.js';
import { createNoise } from '../noise.js';
import { buildSkeleton } from './skeleton.js';
import { atAge } from './age.js';
import { buildWood, createBarkMesh } from './bark.js';
import { createFoliage } from './foliage.js';
import { mixLeafShapes } from './leafVariation.js';
import { addFlowers } from './flowers.js';
import { createDetails } from './details.js';
import { lightCrown } from './fantasy.js';
import { seasonProfile, seasonLeaves, createSnow, createCanopySnow } from './seasons.js';

export async function generateTree(recipe, { woodBuilder = buildWood, draft = false } = {}) {
  const params = atAge(recipe);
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
  return assembleTree(atAge(params), previous.skeleton, previous.bark, performance.now(), previous);
}

function assembleTree(params, skeleton, bark, startedAt, previous, draft = false) {
  const rng = new Rng(params.seed);
  const sharedFlowers = params.flowers && ['broadleaf', 'savanna', 'tropical', 'bonsai', 'fruit'].includes(params.species);
  const enchanted = params.glowFlowers && params.species === 'fantasy' && params.fantasyForm === 'grove';
  const canopy = enchanted
    ? { ...params, blossomDensity: params.glowFlowers / 200, bloomLayout: 'single', blossomSize: 0.185, flowerDrop: 0, fallingPetals: 0,
      petalHue: 46, petalSaturation: 0.92, petalLightness: 0.78, petalCup: 0.45 }
    : sharedFlowers
    ? { ...params, blossomDensity: params.flowers * 0.003, fallingPetals: 0, flowerDrop: 0,
      blossomSize: params.blossomSize * (params.species === 'bonsai' ? 0.55 : 1) } : params;
  const climate = seasonProfile(canopy);
  const leafParams = climate?.foliageParams ?? canopy;
  const coreGeometry = previous?.params.leafLayout === params.leafLayout && !skeleton.needles && (!climate || climate.keep >= 0.64)
    ? previous?.foliage.core?.mesh.geometry : null;
  const foliage = createFoliage(leafParams, skeleton, params.seed, bark, climate, coreGeometry, draft);
  if (climate) seasonLeaves(foliage, climate, rng.fork('season-loss'), skeleton);
  if (params.species === 'flowering' || sharedFlowers || enchanted) addFlowers(foliage, leafParams, rng.fork('flowers'));
  const makeDetails = () => createDetails(params, skeleton, foliage, bark, rng.fork('details'));
  const capDetails = skeleton.cap ? makeDetails() : null;
  const snow = previous?.snow && previous.climate.snow === climate?.snow
    ? previous.snow : createSnow(bark, climate?.snow);
  if (climate?.snow && (foliage.leafCount || skeleton.cap)) {
    const surface = foliage.fronds ?? capDetails?.find(mesh => mesh.name === 'MushroomCap');
    const cap = surface
      ? createSnow(bark, climate.snow, surface)
      : createCanopySnow(foliage, skeleton, climate.snow);
    if (cap) {
      foliage.canopySnow = cap;
      foliage.mesh.add(cap);
      foliage.vertices += cap.geometry.attributes.position.count;
      foliage.triangles += (cap.geometry.index?.count ?? cap.geometry.attributes.position.count) / 3;
    }
  }

  mixLeafShapes(foliage, params);
  const details = capDetails ?? makeDetails();
  if (skeleton.species === 'fantasy') lightCrown(foliage, leafParams, skeleton, rng.fork('wisps'), bark.wind);
  if (skeleton.roots.contacts) {
    bark.mesh.contacts = skeleton.roots.contacts;
    bark.mesh.raisedBase = skeleton.species === 'mangrove';
  }
  if (skeleton.canes && !bark.mesh.contacts) {
    bark.mesh.contacts = skeleton.canes.map(({ points, radii }) => ({
      x: points[0].x, z: points[0].z, width: radii[0] * 7, depth: radii[0] * 5,
    }));
  }
  let detailVertices = 0;
  let detailTriangles = 0;
  let groundReach = skeleton.roots.clearance;
  for (const mesh of details) {
    detailVertices += mesh.geometry.attributes.position.count;
    detailTriangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    // Near-side ground details can project below the root line in perspective.
    if (!mesh.geometry.hasAttribute('bend')) {
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      groundReach = Math.max(groundReach, max.z, -min.z);
    }
  }
  const group = new THREE.Group();
  const pot = details.find(mesh => mesh.name === 'Planter');
  if (pot) group.position.y = 0.003 - pot.geometry.boundingBox.min.y;
  group.name = `tree-${params.seed}`;
  group.add(bark.mesh, foliage.mesh, ...details);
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
    groundReach,
    bark,
    details,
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
      stems: skeleton.cap ? 1 : skeleton.stems?.length,
      vertices: detailVertices + bark.mesh.geometry.attributes.position.count + foliage.vertices + (core?.attributes.position.count ?? 0)
        + (snow?.geometry.attributes.position.count ?? 0),
      triangles: Math.round(detailTriangles + barkTriangles + foliage.triangles + coreTriangles + (snow?.geometry.index.count ?? 0) / 3),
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
