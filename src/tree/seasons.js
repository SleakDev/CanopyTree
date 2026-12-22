import * as THREE from 'three';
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
  const evergreen = species === 'conifer';
  const tropical = palm || savanna;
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
  const { keep, scale, light, snow } = climate;
  const color = new THREE.Color();
  const matrix = new THREE.Matrix4();
  // Keep willow curtains clear of the floor as their blades fill out.
  const stretch = skeleton.weeping ? new THREE.Vector3(scale, 1, 1) : new THREE.Vector3(scale, scale, scale);
  const base = new THREE.Vector3();
  // A sparse canopy exposes the gap between the abstract crown surface and
  // real twigs. Pull the last rosettes onto wood as the painted core recedes.
  const retreat = skeleton.species === 'deadwood' || skeleton.weeping ? 0 : 1 - smoothstep(keep, 0.23, 0.68);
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
  if (snow && foliage.meshes.length) addCanopySnow(foliage, skeleton, snow);
  if (foliage.core && keep < 0.64) {
    // Once the canopy opens up the painted interior would look like a solid ball.
    foliage.core.mesh.geometry.dispose();
    foliage.core.material.dispose();
    foliage.core.texture.dispose();
    foliage.core = null;
  }
}

// The raised layer reuses the blade's cutout, instance transform and wind
// shader. Leave the green underside intact and stop at each willow shoulder.
function snowBlade(source, willow, amount) {
  const geometry = source.clone();
  const { position, uv, color } = geometry.attributes;
  const edge = 0.1 + 0.26 * amount;
  if (willow) {
    const indices = [];
    for (let i = 0; i < geometry.index.count; i += 3) {
      const a = geometry.index.getX(i);
      if (uv.getY(a) < edge) indices.push(a, geometry.index.getX(i + 1), geometry.index.getX(i + 2));
    }
    geometry.setIndex(indices);
  }
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i);
    const dome = Math.sin(Math.PI * uv.getX(i));
    if (willow) {
      position.setY(i, position.getY(i) - 0.002 - 0.014 * amount * dome * (1 - smoothstep(t, 0, edge)));
    } else {
      position.setZ(i, position.getZ(i) + 0.003 + amount * (0.006 + 0.024 * dome * Math.sin(Math.PI * t)));
    }
    color.setXYZ(i, 1, 1, 1);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addCanopySnow(foliage, skeleton, amount) {
  const { crown, needles, weeping } = skeleton;
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  foliage.snowMeshes = [];
  for (const source of foliage.meshes) {
    const covered = [];
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      const e = matrix.elements;
      const height = smoothstep(e[13], crown.crownBottom, crown.crownTop);
      const up = e[9] / Math.hypot(e[8], e[9], e[10]);
      const drift = Math.sin(e[13] * 8 + Math.sin(e[12] * 2) + Math.cos(e[14] * 2));
      // A willow instance contains a whole curtain, including its horizontal
      // crest. Other leaves face local +Z and can be tested individually.
      const exposure = needles
        ? up + drift * 0.52 + smoothstep(height, 0.9, 1) * 0.65 - 0.58
        : up * 0.8 + height * 0.75 + drift * 0.14;
      if (weeping || (up > 0.04 && exposure > 1.47 - amount * 1.38)) covered.push(i);
    }
    if (!covered.length) continue;
    const geometry = snowBlade(source.geometry, weeping, amount);
    const mesh = new THREE.InstancedMesh(geometry, foliage.material, covered.length);
    mesh.name = `snow-${source.name}`;
    mesh.frustumCulled = false;
    for (const [j, i] of covered.entries()) {
      source.getMatrixAt(i, matrix);
      source.getColorAt(i, tint);
      mesh.setMatrixAt(j, matrix);
      mesh.setColorAt(j, tint.lerp(frost, Math.min(1, amount * 4)));
    }
    foliage.snowMeshes.push(mesh);
    foliage.mesh.add(mesh);
    foliage.vertices += mesh.count * geometry.attributes.position.count;
    foliage.triangles += mesh.count * geometry.index.count / 3;
  }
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
  applyBarkWind(material, bark.wind, Boolean(fronds));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = fronds ? 'CanopySnow' : 'Snow';
  return mesh;
}
