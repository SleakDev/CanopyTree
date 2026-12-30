import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from './rng.js';

/**
 * Stage dressing: two grass beds and a rock cluster around the trunk. The props
 * are deterministic from the tree seed, sit outside the root flare, and are
 * scene furniture only -- never part of the tree, presets, or GLB exports.
 */

const GRASS_BASE = new THREE.Color('#33501d');
const GRASS_MID = new THREE.Color('#5f8a33');
const GRASS_TIP = new THREE.Color('#b7d06d');
const STONE_BASE = new THREE.Color('#8a8172');
const STONE_MOSS = new THREE.Color('#66713f');

function createBlobTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(28,24,18,0.3)');
  gradient.addColorStop(0.5, 'rgba(28,24,18,0.14)');
  gradient.addColorStop(1, 'rgba(28,24,18,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createWindUniforms() {
  return {
    uTime: { value: 0 },
    uWind: { value: 0.2 },
    uGust: { value: 0 },
  };
}

function applyGrassWind(material, wind) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.uniforms.uGust = wind.uGust;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float bend;
        uniform float uTime;
        uniform float uWind;
        uniform float uGust;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayPhase = position.x * 0.85 + position.z * 1.07;
        float sway = sin(uTime * 1.6 + swayPhase) * 0.045 + sin(uTime * 2.9 + swayPhase * 1.7) * 0.018;
        sway *= uWind;
        sway += sin(uTime * 6.2 + swayPhase * 2.1) * uGust * 0.055;
        transformed.x += sway * bend;
        transformed.z += sway * 0.65 * bend;`,
      );
  };
}

function pushVertex(arrays, x, y, z, nx, ny, nz, color, bend) {
  arrays.positions.push(x, y, z);
  arrays.normals.push(nx, ny, nz);
  arrays.colors.push(color.r, color.g, color.b);
  arrays.bends.push(bend);
}

/**
 * A folded blade: left / raised mid-rib / right rows, so the two halves catch the
 * light differently and the tuft reads as foliage rather than a flat decal.
 */
function addBlade(arrays, rng, originX, originZ, height, leanAngle, spreadFactor) {
  const segments = 5;
  const angle = leanAngle + rng.range(-0.32, 0.32);
  const outX = Math.cos(angle);
  const outZ = Math.sin(angle);
  const sideX = -outZ;
  const sideZ = outX;
  const reach = rng.range(0.18, 0.5) * (0.4 + spreadFactor * 0.9);
  const halfBase = rng.range(0.032, 0.058);
  const bladeHeight = height * rng.range(0.58, 1.02) * (1.04 - spreadFactor * 0.12);
  const tintMix = rng.range(0, 0.45);
  const tip = GRASS_TIP.clone().lerp(GRASS_MID, tintMix);
  const base = GRASS_BASE.clone().lerp(GRASS_MID, rng.range(0, 0.35)).multiplyScalar(rng.range(0.86, 1.04));

  const leftNormal = new THREE.Vector3(outX + sideX * 0.8, 0.36, outZ + sideZ * 0.8).normalize();
  const rightNormal = new THREE.Vector3(outX - sideX * 0.8, 0.36, outZ - sideZ * 0.8).normalize();
  const midNormal = new THREE.Vector3(outX, 0.55, outZ).normalize();

  const rows = [];
  for (let s = 0; s <= segments; s++) {
    const t = s / segments;
    const bendAmount = reach * t * t;
    const half = halfBase * (1 - t * 0.74);
    const cx = originX + outX * bendAmount;
    const cz = originZ + outZ * bendAmount;
    const y = bladeHeight * t;
    const rib = half * 0.62;
    const color = base.clone().lerp(tip, t);
    rows.push({
      t,
      left: [cx + sideX * half, y, cz + sideZ * half],
      mid: [cx + outX * rib, y + rib * 0.35, cz + outZ * rib],
      right: [cx - sideX * half, y, cz - sideZ * half],
      color,
    });
  }

  const pushRow = (row, point, normal) => {
    pushVertex(arrays, point[0], point[1], point[2], normal.x, normal.y, normal.z, row.color, Math.pow(row.t, 1.35));
  };

  for (let s = 0; s < segments; s++) {
    const a = rows[s];
    const b = rows[s + 1];
    pushRow(a, a.left, leftNormal);
    pushRow(a, a.mid, midNormal);
    pushRow(b, b.mid, midNormal);
    pushRow(a, a.left, leftNormal);
    pushRow(b, b.mid, midNormal);
    pushRow(b, b.left, leftNormal);
    pushRow(a, a.mid, midNormal);
    pushRow(a, a.right, rightNormal);
    pushRow(b, b.right, rightNormal);
    pushRow(a, a.mid, midNormal);
    pushRow(b, b.right, rightNormal);
    pushRow(b, b.mid, midNormal);
  }
}

function addGrassTuft(arrays, rng, x, z, height, blades) {
  const footprint = 0.26;
  for (let i = 0; i < blades; i++) {
    // Fan the blades outward from the tuft centre instead of letting them
    // criss-cross, so the clump reads as a fountain of grass.
    const spread = footprint * Math.sqrt(rng.float());
    const offsetAngle = rng.range(0, Math.PI * 2);
    const ox = x + Math.cos(offsetAngle) * spread;
    const oz = z + Math.sin(offsetAngle) * spread;
    const spreadFactor = spread / footprint;
    const leanAngle = spread < 0.02 ? rng.range(0, Math.PI * 2) : Math.atan2(oz - z, ox - x);
    addBlade(arrays, rng, ox, oz, height * rng.range(0.78, 1.04), leanAngle, spreadFactor);
  }
}

function createStone(rng, size, tint) {
  // Weld first: a shared surface keeps the noise and normals smooth instead of
  // exploding into flat slabs.
  let geometry = new THREE.IcosahedronGeometry(size, 1);
  geometry = mergeVertices(geometry, 1e-4);
  const position = geometry.attributes.position;
  const phase = rng.range(0, Math.PI * 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const wobble = 1 + 0.12 * Math.sin(x * 31 + y * 47 + z * 39 + phase);
    position.setXYZ(i, x * wobble, y * wobble * 0.8, z * wobble);
  }
  geometry.computeVertexNormals();

  const normals = geometry.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  const base = STONE_BASE.clone().multiplyScalar(tint);
  const scratch = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const up = Math.max(0, normals.getY(i));
    const patch = 0.5 + 0.5 * Math.sin(position.getX(i) * 9 + position.getZ(i) * 7 + phase);
    const moss = Math.pow(up, 2.1) * (0.14 + patch * 0.24);
    scratch.copy(base).lerp(STONE_MOSS, moss);
    const shade = 0.76 + 0.24 * (normals.getY(i) * 0.5 + 0.5);
    scratch.multiplyScalar(shade);
    colors[i * 3] = scratch.r;
    colors[i * 3 + 1] = scratch.g;
    colors[i * 3 + 2] = scratch.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
  });
  return new THREE.Mesh(geometry, material);
}

function addBlobShadow(group, geometry, material, x, z, sx, sz) {
  const blob = new THREE.Mesh(geometry, material);
  blob.rotation.x = -Math.PI / 2;
  blob.position.set(x, 0.005, z);
  blob.scale.set(sx, sz, 1);
  blob.renderOrder = 3;
  group.add(blob);
}

/**
 * @param {object} options
 * @param {string} options.seed        Tree seed; props are deterministic from it.
 * @param {number} options.trunkRadius Base trunk radius, used to clear the roots.
 * @param {number} options.rootFlare   Root flare strength, used for the clear ring.
 */
export function createGroundProps({ seed = 'canopy', trunkRadius = 0.48, rootFlare = 1, rootReach = 0, climate, groundLayout, species } = {}) {
  const group = new THREE.Group();
  group.name = 'GroundProps';

  const rng = new Rng(`${seed}:ground`);
  const grassRng = rng.fork('grass');
  const stoneRng = rng.fork('stones');

  const compact = groundLayout === 'compact';
  const baseRadius = compact ? Math.max(species === 'bonsai' ? 3.16 : 1.72, rootReach * 0.94, trunkRadius * 3.35)
    : Math.max(rootReach, trunkRadius * (1.55 + rootFlare * 0.7)) + 0.45;
  if (compact) {
    const scale = species === 'cactus' || species === 'bonsai' ? 0.62 : 0.82;
    group.scale.setScalar(scale);
  }
  const grassHeight = Math.min(1.45, Math.max(0.62, 0.78 + trunkRadius * 1.0));
  const bladesPerTuft = 30;

  const wind = createWindUniforms();
  const blobTexture = createBlobTexture();
  const blobGeometry = new THREE.PlaneGeometry(1, 1);
  const blobMaterial = new THREE.MeshBasicMaterial({
    map: blobTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });

  // Three islands spread around the trunk so the stage reads from every orbit.
  // Angles avoid dead-front, and each island mixes grass with stones.
  const islands = [
    {
      angle: -0.95,
      radius: 1.4,
      tufts: 2,
      stones: 1,
      pebbles: 0,
      hero: false,
    },
    {
      angle: 1.35,
      radius: 1.18,
      tufts: 1,
      stones: 2,
      pebbles: 1,
      hero: true,
    },
    {
      angle: 3.6,
      radius: 1.52,
      tufts: 1,
      stones: 2,
      pebbles: 2,
      hero: false,
    },
  ];

  const arrays = { positions: [], normals: [], colors: [], bends: [] };
  for (const island of islands) {
    const angle = island.angle + grassRng.range(-0.14, 0.14);
    const radius = baseRadius * island.radius * grassRng.range(0.9, 1.1);

    for (let i = 0; i < island.tufts; i++) {
      const tuftAngle = angle + grassRng.range(-0.26, 0.26);
      const tuftRadius = radius * grassRng.range(0.9, 1.1);
      const x = Math.sin(tuftAngle) * tuftRadius;
      const z = Math.cos(tuftAngle) * tuftRadius;
      addGrassTuft(arrays, grassRng, x, z, grassHeight * grassRng.range(0.8, 1.05), bladesPerTuft);
      addBlobShadow(group, blobGeometry, blobMaterial, x, z, 1.5, 1.05);
    }
  }

  const grassGeometry = new THREE.BufferGeometry();
  grassGeometry.setAttribute('position', new THREE.Float32BufferAttribute(arrays.positions, 3));
  grassGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.normals, 3));
  grassGeometry.setAttribute('color', new THREE.Float32BufferAttribute(arrays.colors, 3));
  grassGeometry.setAttribute('bend', new THREE.Float32BufferAttribute(arrays.bends, 1));
  const originalColors = grassGeometry.attributes.color.array.slice();
  function setClimate(next) {
    const { color, bend } = grassGeometry.attributes;
    color.array.set(originalColors);
    color.needsUpdate = true;
    if (!next) return;
    const tint = new THREE.Color();
    for (let i = 0; i < color.count; i++) {
      tint.fromBufferAttribute(color, i).lerp(next.grass, next.progress * (0.22 + 0.73 * bend.getX(i)));
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }
  if (climate) setClimate(climate);
  const grassMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  applyGrassWind(grassMaterial, wind);
  const grass = new THREE.Mesh(grassGeometry, grassMaterial);
  grass.name = 'GrassTufts';
  group.add(grass);

  // Stones sit between the grass islands, not on top of them, so a rock is
  // visible from almost every orbit.
  for (const island of islands) {
    const stoneAngle = island.angle + 0.55 + stoneRng.range(-0.1, 0.1);
    const stoneRadius = baseRadius * island.radius * stoneRng.range(1.02, 1.16);
    const anchorX = Math.sin(stoneAngle) * stoneRadius;
    const anchorZ = Math.cos(stoneAngle) * stoneRadius;

    for (let i = 0; i < island.stones; i++) {
      const hero = island.hero && i === 0;
      const spread = hero ? 0 : stoneRng.range(0.26, 0.58);
      const away = stoneAngle + stoneRng.range(0.75, 2.2);
      const x = anchorX + Math.sin(away) * spread;
      const z = anchorZ + Math.cos(away) * spread;
      const size = (hero ? 0.42 : stoneRng.range(0.17, 0.29)) * (0.85 + trunkRadius * 0.4);
      const stone = createStone(stoneRng, size, stoneRng.range(0.86, 1.08));
      stone.position.set(x, size * 0.26, z);
      stone.rotation.set(stoneRng.range(-0.12, 0.12), stoneRng.range(0, Math.PI * 2), stoneRng.range(-0.1, 0.1));
      stone.scale.set(stoneRng.range(0.95, 1.25), stoneRng.range(0.82, 1.0), stoneRng.range(0.95, 1.2));
      group.add(stone);
      addBlobShadow(group, blobGeometry, blobMaterial, x, z, size * 2.9, size * 2.3);
    }

    for (let i = 0; i < island.pebbles; i++) {
      const spread = stoneRng.range(0.45, 0.85);
      const away = stoneAngle + stoneRng.range(0.7, 2.4);
      const x = anchorX + Math.sin(away) * spread;
      const z = anchorZ + Math.cos(away) * spread;
      const size = stoneRng.range(0.05, 0.09);
      const pebble = createStone(stoneRng, size, stoneRng.range(0.9, 1.12));
      pebble.position.set(x, size * 0.3, z);
      pebble.rotation.y = stoneRng.range(0, Math.PI * 2);
      group.add(pebble);
      addBlobShadow(group, blobGeometry, blobMaterial, x, z, size * 2.4, size * 2.0);
    }
  }

  function dispose() {
    const geometries = new Set();
    const materials = new Set();
    group.traverse((child) => {
      if (!child.isMesh) return;
      geometries.add(child.geometry);
      if (Array.isArray(child.material)) child.material.forEach((material) => materials.add(material));
      else materials.add(child.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    blobTexture.dispose();
    blobGeometry.dispose();
    blobMaterial.dispose();
    group.clear();
  }

  return { group, windUniforms: [wind], setClimate, dispose };
}
