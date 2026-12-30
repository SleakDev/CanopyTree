import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { applyBarkWind } from './bark.js';

const { lerp, smoothstep } = THREE.MathUtils;
const frost = new THREE.Color('#e1efff');

// Seasonal values are derived for this build only. The saved foliage palette,
// branch streams and rosette layout always belong to the original tree.
export function seasonProfile(params) {
  const { species, season } = params;
  const progress = params.seasonProgress / 100;
  if (!progress || !season || season === 'original') return null;
  const palm = species === 'palm';
  const savanna = species === 'savanna';
  const evergreen = species === 'conifer' || species === 'bamboo';
  const tropical = palm || savanna || species === 'tropical' || species === 'mangrove';
  const winter = season === 'winter';
  const snow = winter ? params.snowCover / 100 * progress : 0;
  let hue, saturation, retention, size, grass;
  switch (season) {
    case 'spring':
      [hue, saturation, retention, size, grass] = [0.18, 0.82, 0.82, 0.82, '#9dc949'];
      break;
    case 'summer':
      [hue, saturation, retention, size, grass] = [0.7, 0.84, 1, 1.14, '#46872c'];
      break;
    case 'autumn':
      [hue, saturation, retention, size, grass] = [-0.76, 1.13, 0.73, 0.96, '#d59639'];
      break;
    case 'winter':
      [hue, saturation, retention, size, grass] = [0.91, 0.49, 1, 1, '#aea792'];
      break;
    case 'dry':
      [hue, saturation, retention, size, grass] = [-0.53, 0.67, savanna ? 0.29 : 0.46, 0.78, '#cbab62'];
      break;
    default:
      return null;
  }
  if (evergreen) {
    retention = season === 'dry' ? 0.85 : 1;
    size = season === 'summer' ? 1.06 : 1;
    hue = winter ? 1 : season === 'dry' ? 0.02 : season === 'spring' ? 0.43 : 0.81;
    saturation = winter ? 0.43 : 0.7;
  } else if (tropical && season === 'autumn') {
    hue = 0.03;
    saturation = 0.64;
    retention = 0.85;
    grass = '#aa9e53';
  }
  if (palm && season === 'dry') hue = 0.06;
  if (species === 'baobab' && season === 'dry') retention = 0;
  const spring = season === 'spring';
  const flowers = spring ? Math.min(1, params.blossomDensity * 1.23)
    : season === 'summer' ? params.blossomDensity * 0.28 : 0;
  return {
    progress, snow, grass: new THREE.Color(grass).lerp(frost, snow),
    keep: lerp(1, retention, progress),
    scale: lerp(1, size, progress),
    light: lerp(1, spring ? 1.48 : season === 'summer' ? 0.78 : winter ? 0.46 : 1, progress),
    foliageParams: {
      ...params,
      leafHue: lerp(params.leafHue, hue, progress),
      leafSaturation: lerp(params.leafSaturation, saturation, progress),
      blossomDensity: lerp(params.blossomDensity, flowers, winter ? Math.min(1, progress * 2) : progress),
      fallingPetals: params.fallingPetals * lerp(1, spring ? 1 : 0, progress),
    },
  };
}

// Compact existing instance buffers in place. Sampling after placement prevents
// a shed leaf from changing the RNG sequence of every leaf that follows it.
export function seasonLeaves(foliage, climate, rng, skeleton) {
  const { keep, scale, light } = climate;
  const color = new THREE.Color();
  const matrix = new THREE.Matrix4();
  // Keep willow curtains clear of the floor as their blades fill out.
  const stretch = skeleton.weeping ? new THREE.Vector3(scale, 1, 1) : new THREE.Vector3(scale, scale, scale);
  const base = new THREE.Vector3();
  // A sparse canopy exposes the gap between the abstract crown surface and
  // real twigs. Pull the last rosettes onto wood as the painted core recedes.
  const retreat = skeleton.species === 'deadwood' || skeleton.species === 'baobab' || skeleton.weeping
    ? 0 : 1 - smoothstep(keep, 0.23, 0.68);
  for (const mesh of foliage.meshes) {
    const loss = rng.fork(mesh.name);
    let kept = 0;
    for (let i = 0; i < mesh.count; i++) {
      if (!loss.chance(keep)) continue;
      mesh.getMatrixAt(i, matrix);
      if (retreat && skeleton.tips.length) {
        base.setFromMatrixPosition(matrix);
        let closest = null;
        let distance = Infinity;
        for (const tip of skeleton.tips) {
          const d = base.distanceToSquared(tip.position);
          if (d < distance) {
            distance = d;
            closest = tip.position;
          }
        }
        matrix.setPosition(base.lerp(closest, retreat));
      }
      mesh.getColorAt(i, color);
      color.multiplyScalar(light);
      mesh.setMatrixAt(kept, matrix.scale(stretch));
      mesh.setColorAt(kept++, color);
    }
    const lost = mesh.count - kept;
    mesh.count = kept;
    foliage.leafCount -= lost;
    foliage.vertices -= lost * mesh.geometry.attributes.position.count;
    foliage.triangles -= lost * mesh.geometry.index.count / 3;
  }
  if (foliage.core && keep < 0.64) {
    // Once the canopy opens up the painted interior would look like a solid ball.
    foliage.core.mesh.geometry.dispose();
    foliage.core.material.dispose();
    foliage.core.texture.dispose();
    foliage.core = null;
  }
}

// The polygonizer is CPU-only scratch space. Each build copies out its own
// geometry so dragging Snow cover can reuse the grid without touching live meshes.
const snowResolution = 60;
let snowGrid;

// Sample the canopy from above. Each column catches snow only at the first
// surface it meets, so buried leaves and hanging curtains stay green.
export function createCanopySnow(foliage, skeleton, amount) {
  const { crown, needles, weeping } = skeleton;
  const tops = new Map();
  const cell = THREE.MathUtils.clamp(crown.halfW / 15, 0.1, 0.32);
  const matrix = new THREE.Matrix4();
  const point = new THREE.Vector3();
  for (const source of foliage.meshes) {
    const { position, uv } = source.geometry.attributes;
    const samples = [];
    for (let j = 0; j < position.count; j++) {
      if (Math.abs(uv.getX(j) - 0.5) > 0.01) continue;
      if (uv.getY(j) > (weeping ? 0.29 : 0.87)) break;
      samples.push(new THREE.Vector3().fromBufferAttribute(position, j));
    }
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      for (const sample of samples) {
        point.copy(sample).applyMatrix4(matrix);
        const key = Math.round(point.x / cell) + 65536 * Math.round(point.z / cell);
        const top = tops.get(key);
        if (!top) tops.set(key, point.clone());
        else if (point.y > top.y) top.copy(point);
      }
    }
  }
  if (!tops.size) return null;

  // A compact, flattened density kernel blends adjacent deposits into one
  // rounded cap, while gaps between boughs remain open. Reserve an air border
  // on all sides for marching cubes and its central-difference normals.
  const bounds = new THREE.Box3();
  for (const top of tops.values()) bounds.expandByPoint(top);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const n = snowResolution;
  const dx = Math.max(size.x / (n - 6), size.z / (n - 6), cell * 0.4) + cell * 6 / (n - 6);
  const dy = Math.max(size.y / (n - 6), cell * 0.2) + cell * 3 / (n - 6);
  const cubes = snowGrid ??= new MarchingCubes(n, undefined, false, false, 48000);
  cubes.reset();
  cubes.isolation = 0.42;
  const rx = cell * (1.45 + amount * 1.48) / dx;
  const ry = Math.max(1.6, cell * (0.72 + amount * 0.72) / dy);
  for (const [key, top] of tops) {
    let exposure = 0;
    for (const offset of [-1, 1, -65536, 65536]) {
      const neighbor = tops.get(key + offset);
      if (neighbor) exposure += 1 - smoothstep(neighbor.y - top.y, 0, cell * 1.8);
    }
    const height = size.y ? smoothstep(top.y, bounds.min.y, bounds.max.y) : 1;
    const drift = Math.sin(top.x * 3.1 + top.z) * Math.cos(top.z * 3.7 - top.y);
    const score = exposure * 0.105 + height * (needles ? 0.28 : 0.56) + drift * 0.21;
    const weight = smoothstep(score + amount * 1.1, 0.94, 1.25);
    if (!weight) continue;
    const cx = (top.x - center.x) / dx + n / 2;
    const cy = (top.y - center.y) / dy + n / 2;
    const cz = (top.z - center.z) / dx + n / 2;
    for (let z = Math.ceil(cz - rx); z <= cz + rx; z++) {
      for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
        const slice = 1 - ((z - cz) / rx) ** 2 - ((y - cy) / ry) ** 2;
        if (slice <= 0) continue;
        for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
          const falloff = slice - ((x - cx) / rx) ** 2;
          if (falloff > 0) cubes.field[x + n * (y + n * z)] += weight * falloff ** 3;
        }
      }
    }
  }
  cubes.update();
  const count = cubes.count;
  if (!count) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(cubes.positionArray.slice(0, count * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(cubes.normalArray.slice(0, count * 3), 3));
  geometry.scale(dx * n / 2, dy * n / 2, dx * n / 2);
  geometry.translate(center.x, center.y, center.z);
  const material = new THREE.MeshStandardMaterial({ color: frost, roughness: 1 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, foliage.uniforms[0]);
    shader.vertexShader = `uniform float uTime, uWind, uGust;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float phase = dot(position, vec3(1.7, 2.3, 1.1));
        transformed.x += (sin(uTime * 1.9 + phase) * uWind + sin(uTime * 7.3 + phase * 2.1) * uGust) * 0.018;
        transformed.z += cos(uTime * 1.4 + phase * 1.3) * uWind * 0.009;`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'CanopySnow';
  return mesh;
}

// Copy the bend field onto the thin raised layer so both surfaces move
// together, including remeshed wood and the additional flex of palm fronds.
export function createSnow(bark, amount, fronds = null) {
  if (!amount) return null;
  const { attributes: { position, normal, bend, frondFlex }, index } = (fronds ?? bark.mesh).geometry;
  const threshold = 0.99 - amount * 0.79;
  const points = [];
  const weights = [];
  const flex = [];
  const indices = [];
  const triangle = [0, 0, 0];
  const emit = (a, b, t) => {
    const y = lerp(position.getY(a), position.getY(b), t);
    const up = lerp(normal.getY(a), normal.getY(b), t);
    const depth = 0.002 + 0.035 * (up - threshold);
    points.push(
      lerp(position.getX(a), position.getX(b), t) + depth * lerp(normal.getX(a), normal.getX(b), t),
      y + depth * up,
      lerp(position.getZ(a), position.getZ(b), t) + depth * lerp(normal.getZ(a), normal.getZ(b), t),
    );
    weights.push(lerp(bend.getX(a), bend.getX(b), t));
    if (frondFlex) flex.push(lerp(frondFlex.getX(a), frondFlex.getX(b), t));
  };
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    for (let j = 0; j < 3; j++) triangle[j] = index ? index.getX(i + j) : i + j;
    const start = weights.length;
    for (let j = 0; j < 3; j++) {
      const a = triangle[j], b = triangle[(j + 1) % 3];
      const da = normal.getY(a) - threshold, db = normal.getY(b) - threshold;
      if (da > 0) emit(a, a, 0);
      if ((da > 0) !== (db > 0)) emit(a, b, da / (da - db));
    }
    for (let j = start + 2; j < weights.length; j++) indices.push(start, j - 1, j);
  }
  if (!indices.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('bend', new THREE.Float32BufferAttribute(weights, 1));
  if (frondFlex) geometry.setAttribute('frondFlex', new THREE.Float32BufferAttribute(flex, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: frost, roughness: 1, side: THREE.DoubleSide });
  applyBarkWind(material, bark.wind, Boolean(frondFlex));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = fronds ? 'CanopySnow' : 'Snow';
  return mesh;
}
