import * as THREE from 'three';
import { createNoise } from '../noise.js';
import { Rng } from '../rng.js';

// Choose whole rosettes before placing blades. Hidden sites still consume their
// usual placement draws, so opening a gap doesn't reshuffle the rest of the tree.
export function varyAnchors(anchors, params, crown) {
  const { canopyGaps, clumping, clusterColor, tipDensity, species } = params;
  if (!canopyGaps && !clumping && !clusterColor && tipDensity >= 100) return;
  const gaps = canopyGaps && species !== 'deadwood' && createNoise(`${params.seed}:canopy-gaps`);
  const patches = [];
  const tips = tipDensity < 100 && species !== 'deadwood' && new Rng(`${params.seed}:tip-density`);
  const colors = clusterColor && new Rng(`${params.seed}:cluster-color`);
  const groups = new Map();
  const cell = Math.max(0.35, crown.halfW * 0.23);
  const bunches = clumping && new Map();
  for (const [i, anchor] of anchors.entries()) {
    const { position, normal, kind } = anchor;
    if (colors) {
      const key = anchor.cluster ?? i;
      if (!groups.has(key)) groups.set(key, colors.range(-clusterColor, clusterColor));
      anchor.hueShift += groups.get(key);
    }
    if (kind === 'tip' && tips && !tips.chance(tipDensity / 100)) anchor.hidden = true;
    if (gaps) {
      // Willow blades start at the dome center; sample their outer shoulders.
      const r = anchor.radius ?? 0;
      const x = position.x + normal.x * r;
      const z = position.z + normal.z * r;
      const field = gaps.n01(x / cell * 0.65, position.y / cell * 0.65, z / cell * 0.65);
      patches.push({ anchor, field });
    }
    if (bunches && kind === 'cluster') {
      const key = `${anchor.cluster}:${Math.floor(position.x / cell)}:${Math.floor(position.y / cell)}:${Math.floor(position.z / cell)}`;
      const center = bunches.get(key);
      if (center) position.lerp(center, clumping * 0.0086);
      else bunches.set(key, position);
    }
  }
  // Noise ranges vary between seeds. Ranking keeps the dial responsive at
  // both ends and leaves some foliage even on a very small crown.
  if (gaps) {
    patches.sort((a, b) => a.field - b.field);
    const remove = Math.floor(patches.length * 0.62 * canopyGaps / 100);
    for (let i = 0; i < remove; i++) patches[i].anchor.hidden = true;
  }
}

// Vertex tint survives static and skinned GLB baking, including opaque blades.
export function tintTips(geometry, gradient) {
  if (!gradient) return;
  const { uv, color } = geometry.attributes;
  for (let i = 0; i < color.count; i++) {
    const t = uv.getY(i) ** 1.5 * Math.abs(gradient) / 100;
    const warm = gradient > 0;
    color.setXYZ(i,
      color.getX(i) * (1 + (warm ? 1.65 : -0.78) * t),
      color.getY(i) * (1 + (warm ? -0.24 : 0.12) * t),
      color.getZ(i) * (1 + (warm ? -0.66 : 3.5) * t),
    );
  }
}

// Split only after seasonal loss and snow sampling. Both shapes share one
// material and a two-tile texture, so GLB export still bakes a single mesh.
export function mixLeafShapes(foliage, params) {
  if (!foliage.texture?.userData.mixedLeaves || !foliage.leafCount) return;
  const mix = params.leafMix / 100;
  const rng = new Rng(`${params.seed}:leaf-mix`);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (const mesh of [...foliage.meshes]) {
    const picks = new Uint8Array(mesh.count);
    let count = 0;
    for (let i = 0; i < mesh.count; i++) {
      if (rng.chance(mix)) picks[i] = 1;
      count += picks[i];
    }
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5);
    if (!count) continue;
    const other = new THREE.InstancedMesh(mesh.geometry.clone(), mesh.material, count);
    other.name = `${mesh.name}-second`;
    other.frustumCulled = false;
    const right = other.geometry.attributes.uv;
    for (let i = 0; i < right.count; i++) right.setX(i, right.getX(i) + 0.5);
    let kept = 0;
    let moved = 0;
    for (let i = 0; i < mesh.count; i++) {
      const target = picks[i] ? other : mesh;
      const dst = picks[i] ? moved++ : kept++;
      mesh.getMatrixAt(i, matrix);
      mesh.getColorAt(i, color);
      target.setMatrixAt(dst, matrix);
      target.setColorAt(dst, color);
    }
    mesh.count = kept;
    foliage.meshes.push(other);
    foliage.mesh.add(other);
  }
}
