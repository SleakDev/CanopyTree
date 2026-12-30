import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng, hashString } from '../rng.js';
import { createNoise } from '../noise.js';
import { createPalmFoliage } from './palm.js';
import { bambooAnchors } from './bamboo.js';
import { baobabAnchors } from './baobab.js';
import { woodWindGLSL } from './bark.js';
import { LEAF_SHAPES } from '../leafShapes.js';
import { tintTips, varyAnchors } from './leafVariation.js';

const TAU = Math.PI * 2;
const pastel = new THREE.Color(0.56, 0.56, 0.69);
const LEAF_LENGTH = 0.52;
const LEAF_HALF_WIDTH = 0.152;

// Keep the original High anchor budget independent of blade tessellation.
const BASE_ROSETTES = 620;

// Keep the painted pixels, not live GPU resources. Thumbnails and discarded
// builds still own and dispose their texture wrappers independently.
const paintedLeaves = new Map();
let mixedLeaves;
let strapCanvas;
let canopyPaint;

function paintedTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** True when a sampled lobe point has been swallowed by another lobe. */
function isBuried(crown, cluster, selected, point) {
  for (const other of crown.clusters) {
    const margin = other === cluster ? 1.0 : 1.02;
    for (const lobe of other.lobes) {
      if (lobe === selected) continue;
      const dx = (point.x - lobe.center.x) / (lobe.radii.x * margin);
      const dy = (point.y - lobe.center.y) / (lobe.radii.y * margin);
      const dz = (point.z - lobe.center.z) / (lobe.radii.z * margin);
      if (dx * dx + dy * dy + dz * dz < 1) return true;
    }
  }
  return false;
}

/**
 * A painted ovate leaf. The silhouette lives in the texture, so leaves stay
 * smooth and readable at any distance instead of turning into hard triangles.
 */
function createLeafTexture({ leafShape, secondaryShape, leafMix }) {
  if (!leafMix || leafShape === secondaryShape) return paintedTexture(paintLeaf(leafShape));
  if (leafMix === 100) return paintedTexture(paintLeaf(secondaryShape));
  const key = `${leafShape}:${secondaryShape}`;
  if (mixedLeaves?.key !== key) {
    const first = paintLeaf(leafShape);
    const canvas = document.createElement('canvas');
    canvas.width = first.width * 2;
    canvas.height = first.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(first, 0, 0);
    ctx.drawImage(paintLeaf(secondaryShape), first.width, 0);
    mixedLeaves = { key, canvas };
  }
  const texture = paintedTexture(mixedLeaves.canvas);
  texture.userData.mixedLeaves = true;
  return texture;
}

function paintLeaf(shape) {
  if (paintedLeaves.has(shape)) return paintedLeaves.get(shape);
  const width = 160;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  const path = new Path2D(LEAF_SHAPES.find(item => item.value === shape).path);

  ctx.fillStyle = '#ffffff';
  ctx.fill(path);

  // Shade inside the leaf only.
  ctx.save();
  ctx.clip(path);

  const vertical = ctx.createLinearGradient(0, 256, 0, 0);
  vertical.addColorStop(0, 'rgba(146,154,132,1)');
  vertical.addColorStop(0.45, 'rgba(204,212,186,1)');
  vertical.addColorStop(1, 'rgba(242,247,224,1)');
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, width, height);

  // Soft light pooling on the upper-left half of the blade.
  const glow = ctx.createRadialGradient(58, 84, 6, 58, 84, 150);
  glow.addColorStop(0, 'rgba(255,255,255,0.22)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Midrib and side veins.
  ctx.strokeStyle = 'rgba(150,160,140,0.42)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(80, 240);
  ctx.quadraticCurveTo(78, 130, 80, 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(150,160,140,0.3)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 6; i++) {
    const y = 58 + i * 31;
    const spread = 30 - Math.abs(i - 2.4) * 4;
    ctx.beginPath();
    ctx.moveTo(80, y + 12);
    ctx.quadraticCurveTo(80 - spread * 0.55, y - 4, 80 - spread, y - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(80, y + 12);
    ctx.quadraticCurveTo(80 + spread * 0.55, y - 4, 80 + spread, y - 18);
    ctx.stroke();
  }

  // Darker rim keeps leaf edges from dissolving into the canopy.
  ctx.strokeStyle = 'rgba(120,132,108,0.38)';
  ctx.lineWidth = 5;
  ctx.stroke(path);
  ctx.restore();

  paintedLeaves.set(shape, canvas);
  return canvas;
}

function samplePoints(points, t) {
  if (points.length === 1) return points[0].clone();
  const scaled = clamp(t, 0, 1) * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return points[index].clone().lerp(points[index + 1], local);
}

/**
 * Conifers wrap their foliage around the trunk. Each whorl gets three concentric
 * rings of leaf anchors -- an inner filler ring, a middle mass, and an outer skirt
 * that hangs slightly lower. Anchors carry the cone's surface normal, so every fan
 * lies against the tier and the blades read as one continuous wrapped bough rather
 * than tufts on radial spokes. A short apex stack keeps the leader leafy.
 */
function collectConiferAnchors(anchors, params, skeleton, crown, rng) {
  const tapered = params.needleProfile === 'tapered';
  const density = clamp(params.leafDensity, 0.35, 1.8);
  const baseLeafCount = clamp(Math.round(params.rosetteLeaves * 1.1), 5, 14);
  const span = Math.max(0.001, crown.crownTop - crown.crownBottom);
  const tiers = skeleton.tiers ?? [];
  const rings = [
    // Inner fill, middle mass, and an outer skirt that hangs lower than the
    // tier above, so each whorl reads as a stepped bough instead of one cone.
    { radius: 0.5, drop: 0.02, size: 0.84, bias: -0.12 },
    { radius: 0.85, drop: 0.09, size: 0.94, bias: -0.02 },
    { radius: 1.03, drop: 0.22, size: 1.0, bias: 0.0 },
  ];
  const spacing = 0.12 / density;
  const irregularity = clamp(params.gnarl ?? 0.4, 0, 1);

  for (let w = 0; w < tiers.length; w++) {
    const tier = tiers[w];
    const exposure = clamp((tier.center.y - crown.crownBottom) / span, 0, 1);
    // Each tier gets its own lobed, slightly tilted ring so no two whorls share
    // exactly the same outline.
    const lobeDepth = rng.range(-0.1, 0.1) * (0.5 + irregularity);
    const lobePhase = rng.range(0, TAU);
    const tilt = tier.radius * rng.range(0.015, 0.055) * (0.4 + irregularity);
    const densityScale = rng.range(0.85, 1.15);

    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      const radius = Math.max(0.12, tier.radius * ring.radius * rng.range(0.94, 1.04));
      const ringY = tier.center.y - ring.drop * tier.radius;
      // Anchor count follows the ring length, so a wide lower tier gets more
      // leaves instead of stretching the same fan around a longer circle.
      const count = clamp(Math.round(((TAU * radius) / spacing) * densityScale), 6, 40);
      const phase = rng.range(0, TAU) + r * 0.83 + w * 0.37;

      for (let k = 0; k < count; k++) {
        // A few gaps keep the tier edge from reading as a perfect circle.
        if (rng.chance(0.025 + irregularity * 0.035)) continue;
        const azimuth = phase + (k / count) * TAU + rng.range(-0.05, 0.05);
        const dx = Math.cos(azimuth);
        const dz = Math.sin(azimuth);
        const lobe =
          1 +
          lobeDepth * Math.cos(azimuth * 2 + lobePhase) +
          lobeDepth * 0.45 * Math.cos(azimuth * 3 - lobePhase * 1.7);
        const radial = radius * lobe * rng.range(0.96, 1.04);
        const y = ringY + Math.cos(azimuth - lobePhase) * tilt + rng.range(-0.045, 0.045);

        anchors.push({
          position: new THREE.Vector3(
            tier.center.x + dx * radial,
            y,
            tier.center.z + dz * radial,
          ),
          // Cone surface normal: outward with a slight upward tilt. The blade
          // fan then lies in the tier's tangent plane, shingled over its
          // neighbours.
          normal: new THREE.Vector3(dx, 0.26 + (1 - ring.radius) * 0.2, dz).normalize(),
          // Blades leave the tier mostly outward; the sculpted arc in the mesh
          // supplies the downward curl, just as in the reference.
          flow: new THREE.Vector3(dx, -0.24 - ring.radius * 0.12, dz).normalize(),
          size: ring.size * rng.range(0.88, 1.12) * (tapered ? 1.26 - exposure * 0.67 : 1),
          leafCount: clamp(baseLeafCount + rng.int(-2, 2), 4, 14),
          kind: 'needle',
          cluster: w,
          exposureOffset: tapered ? ring.bias - 0.26 + exposure * 0.05 + (w % 2) * 0.08 : ring.bias + exposure * 0.12,
          hueShift: rng.range(-4, 4),
        });
      }
    }
  }

  // Wrap the leader as well: shrinking rings along the trunk curve plus a small
  // cap, so the spire tapers into leaves instead of a bare trunk spike.
  const coneBase = skeleton.crown.cone?.baseRadius ?? crown.halfW;
  for (let i = 0; i < 6; i++) {
    const t = 0.92 + i * 0.014;
    const center = samplePoints(skeleton.trunk.points, t);
    if (tapered) center.y += i * 0.023;
    const coneRadius = Math.max(0.07, coneBase * Math.pow(1 - t, 1.02));
    const radius = tapered ? coneRadius * (1 - i / 5) : Math.max(0.07, coneRadius * 0.95);
    const count = clamp(Math.round((TAU * radius) / 0.055), 5, 16);
    const phase = rng.range(0, TAU) + i * 0.9;
    for (let k = 0; k < count; k++) {
      const azimuth = phase + (k / count) * TAU;
      const dx = Math.cos(azimuth);
      const dz = Math.sin(azimuth);
      anchors.push({
        position: new THREE.Vector3(center.x + dx * radius, center.y, center.z + dz * radius),
        normal: new THREE.Vector3(dx, 0.4, dz).normalize(),
        flow: new THREE.Vector3(dx, tapered ? -1.8 : -0.35, dz).normalize(),
        size: (tapered ? 0.78 - i * 0.09 : Math.max(0.36, 0.6 - i * 0.04)) * rng.range(0.92, 1.08),
        leafCount: clamp(baseLeafCount - i, 3, 12),
        kind: 'needle',
        cluster: tiers.length,
        exposureOffset: tapered ? -0.25 : 0.18,
        hueShift: rng.range(-3, 3),
      });
    }
  }
}

/**
 * Two staggered layers wrap each dome. Blades begin near its crest, sweep over
 * its shoulder and end at different heights, leaving room between the tips.
 */
function collectWillowAnchors(params, skeleton, rng) {
  const anchors = [];
  const fork = skeleton.trunk.fork;
  const coverageRng = rng.fork('placement-coverage');

  for (const [clusterIndex, cluster] of skeleton.crown.clusters.entries()) {
    const { center, radii, phase, strandDrop } = cluster;
    const domeAzimuth = Math.atan2(center.z - fork.z, center.x - fork.x);
    const count = clamp(Math.round(22 * params.leafDensity), 10, 42);
    const crestCount = Math.ceil(count / 2.8);
    for (let i = 0; i < count + crestCount; i++) {
      const crest = i >= count;
      const alignment = coverageRng.float() * 100 < params.leafAlignmentApply ? params.leafAlignment : 0;
      const droop = coverageRng.float() * 100 < params.leafDroopApply ? params.leafDroop : 0;
      const gravity = coverageRng.float() * 100 < params.leafGravityApply ? params.leafGravity : 0;
      const angle = phase + TAU * (crest ? (i - count + 0.5) / crestCount : i / count)
        + rng.range(-0.1, 0.1) * (1 - alignment * 0.85);
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const radius = 1 / Math.hypot(dx / radii.x, dz / radii.z);
      const capHeight = radii.y * rng.range(0.90, 1.06);
      const facing = Math.cos(angle - domeAzimuth);
      const lengthFactor = clusterIndex === 0 ? 0.9 : 0.74 + facing * 0.26;
      const sag = 1 + droop * 0.22 + gravity * 0.18;
      // Limit the lowest curtains before instancing so they clear the floor.
      const drop = crest
        ? capHeight * rng.range(0.12, 0.45)
        : Math.min(center.y - 0.25, strandDrop * lengthFactor * sag * rng.range(0.58, 1.18));
      const height = Math.max(0.25, capHeight + drop);
      const position = new THREE.Vector3(center.x, center.y + capHeight, center.z);
      const capShare = capHeight / height;
      anchors.push({
        position,
        normal: new THREE.Vector3(dx, crest ? 0.65 : 0.18, dz).normalize(),
        angle,
        cluster: clusterIndex,
        width: rng.range(0.62, 0.86) * params.leafSize * (crest ? 0.88 : 1),
        radius: radius * (crest ? rng.range(0.54, 0.87) : rng.range(0.88, 1.09)),
        height,
        capProfile: capShare < 0.31 ? 0 : capShare < 0.475 ? 1 : capShare < 0.67 ? 2 : 3,
        exposureOffset: crest ? 0.06 : rng.range(-0.24, 0.08),
        hueShift: rng.range(-5, 6),
      });
    }
  }
  return anchors;
}

/** A dark inner cone fills the gaps between whorls without reading as a wall. */
function createConiferCore(skeleton, seed, params) {
  const texture = createCanopyTexture(seed, params);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  // Start just under the lowest foliage tier and stay wide enough that a sight
  // line through a tier gap lands on shaded needles, never on the background.
  const startT = 0.3;
  const basePoint = samplePoints(skeleton.trunk.points, startT);
  // Stop the dark core short of the tip; the apex blades close the last stretch.
  const apex = samplePoints(skeleton.trunk.points, 0.965);
  const axis = apex.clone().sub(basePoint);
  const length = Math.max(0.5, axis.length());
  const coneBase = skeleton.crown.cone?.baseRadius ?? skeleton.crown.halfW;
  const baseRadius = Math.max(0.25, coneBase * (1 - startT) * 0.6);
  const geometry = new THREE.CylinderGeometry(0.05, baseRadius, length, 16, 4, true);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'crown-core';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.position.copy(basePoint).addScaledVector(axis, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  return { mesh, material, texture };
}

/** A curved card whose UVs map the painted leaf texture. */
function createLeafGeometry(rows, curl = 0.3, fold = 0) {
  const amount = clamp(curl, 0, 1);
  // Fold is pinned at the base: the stem stays attached to the branch and the
  // bend builds along the blade toward the tip. Nothing rotates at t = 0, so
  // the base row stays exactly where the branch attaches it.
  const foldAngle = clamp(fold, 0, 1) * 0.6;
  // The fold is a circular arc whose curvature grows from zero at the base to
  // `foldAngle` at the tip. Integrating the tangent along the midrib keeps the
  // blade's arc length intact, so the leaf swings away from its pinned base
  // instead of shrinking or bunching up as it would if each row rotated about
  // the root.
  const curvature = foldAngle / LEAF_LENGTH;
  const flat = Math.abs(curvature) < 1e-6;
  // Cup across the width and bend along the length. Tuned so the default 0.3
  // reproduces the original card exactly, while 0 lies almost flat and 1 gives
  // a strongly cupped, tip-curled blade.
  const edgeCup = 0.007 + amount * 0.07;
  const lengthBend = amount * amount * 0.12;
  const sections = rows;
  const columns = 5;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    const angle = foldAngle * t;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const arc = t * LEAF_LENGTH;
    // Centerline of the bent midrib (zero at the base, t = 1 at the tip).
    const coreY = flat ? arc : Math.sin(curvature * arc) / curvature;
    const coreZ = flat ? 0 : (Math.cos(curvature * arc) - 1) / curvature;
    for (let j = 0; j < columns; j++) {
      const u = (j / (columns - 1)) * 2 - 1;
      const edge = Math.abs(u);
      const x = u * LEAF_HALF_WIDTH;
      const bladeZ = 0.01 * (1 - edge) - edgeCup * Math.pow(edge, 1.6) - lengthBend * t * t;
      // The blade's local depth rides the rotated frame, so the cup and tip
      // curl follow the fold rather than fighting it.
      const y = coreY + bladeZ * sin;
      const z = coreZ + bladeZ * cos;
      positions.push(x, y, z);
      uvs.push((u + 1) * 0.5, t);
      const shade = 0.92 + t * 0.08;
      colors.push(shade, shade, shade);
    }
  }

  for (let i = 0; i < sections; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A sculpted conifer blade rather than a flat card. The reference leaves are
 * thick, V-folded straps that leave the tier almost flat and curl down toward a
 * sharp tip, so the silhouette comes from real geometry and the fold catches
 * light on two planes. Length runs along +Y; the fold and droop live in Z.
 */
function createConiferBlade(rows = 9, curl = 0.9, fold = 0.024) {
  const length = 0.66;
  const maxHalfWidth = 0.1;
  const sections = rows;
  const columns = 5;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const curlAmount = clamp(curl, 0, 1.6);

  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    // Narrow at the stem, broadest a third of the way out, pointed at the tip.
    const profile = Math.max(0.02, Math.sin(Math.PI * (0.14 + 0.86 * t)));
    const halfWidth = maxHalfWidth * Math.pow(profile, 0.85) * (1 - 0.12 * t);
    // The arc grows toward the tip, so the base lies along the tier and only the
    // outer half hangs.
    const droop = curlAmount * 0.26 * Math.pow(t, 2.1);

    for (let j = 0; j < columns; j++) {
      const u = (j / (columns - 1)) * 2 - 1;
      const edge = Math.abs(u);
      // Raised centre ridge with edges dropping away: a shallow V, not a cup.
      const ridge = (1 - edge) * fold - edge * fold * 0.45;
      positions.push(u * halfWidth, t * length, ridge - droop);
      uvs.push((u + 1) * 0.5, t);
      // Bake a soft lengthwise light: bright tip, slightly darker stem and edges.
      const shade = clamp(0.86 + t * 0.17 - edge * 0.07, 0.6, 1.06);
      colors.push(shade, shade, shade);
    }
  }

  for (let i = 0; i < sections; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Opaque shading for the sculpted conifer blade. The silhouette is geometry, so
 * this only needs a soft lengthwise gradient and a faint centre highlight.
 */
function createConiferBladeTexture() {
  if (strapCanvas) return paintedTexture(strapCanvas);
  const width = 64;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const shade = ctx.createLinearGradient(0, height, 0, 0);
  shade.addColorStop(0, 'rgba(214,222,198,1)');
  shade.addColorStop(0.55, 'rgba(240,246,226,1)');
  shade.addColorStop(1, 'rgba(253,255,242,1)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  const highlight = ctx.createLinearGradient(0, 0, width, 0);
  highlight.addColorStop(0, 'rgba(255,255,255,0)');
  highlight.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  highlight.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = highlight;
  ctx.fillRect(0, 0, width, height);

  strapCanvas = canvas;
  return paintedTexture(canvas);
}

/**
 * One indexed surface from the crest to the hanging tip. The upper midrib
 * follows an ellipse; below the shoulder it falls almost vertically. Lobes
 * sweep toward the tip on either side of an unbroken, slightly twisted spine.
 */
function createWillowStrandBlade(capShare, rows, curl, fold, pointed) {
  const columns = 5;
  const shoulder = 0.36;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const arc = Math.min(1, t / shoulder) * Math.PI * 0.5;
    const skirt = Math.max(0, (t - shoulder) / (1 - shoulder));
    const y = capShare * (1 - Math.cos(arc)) + (1 - capShare) * skirt;
    const z = 0.09 + 0.91 * Math.sin(arc) + 0.07 * skirt - (0.07 + curl * 0.14) * skirt ** 2;
    const drift = 0.13 * Math.sin(t * 4.6) * t;
    const width = THREE.MathUtils.smoothstep(t, 0, 0.1) * (1 - t * 0.32);
    const terminal = THREE.MathUtils.smoothstep(t, 0.81, 0.9);
    const tipWidth = Math.sin(Math.PI * clamp((t - 0.8) / 0.2, 0, 1)) ** 0.65;

    for (let j = 0; j < columns; j++) {
      const u = (j / (columns - 1)) * 2 - 1;
      const edge = Math.abs(u);
      const phase = THREE.MathUtils.euclideanModulo(t * 5.2 + 0.16 + Math.sign(u) * 0.16, 1);
      // Deep cuts reach inward between staggered lobes. Sweeping the widest
      // point down makes each one read like a petal on the continuous spine.
      const lobe = Math.sin(Math.PI * phase ** 1.55) ** 0.75;
      const halfWidth = THREE.MathUtils.lerp(0.055 + width * (0.095 + 0.38 * lobe), 0.24 * tipWidth, terminal)
        * (pointed ? 0.9 - 0.27 * t : 1);
      const foldDepth = width * edge * (0.013 + fold * 0.065 - 0.022 * lobe);
      const sweep = edge * width * lobe * 0.064 * (1 - terminal) * (0.7 + (1 - capShare) * 0.3);
      positions.push(
        drift + u * halfWidth,
        y + foldDepth * Math.cos(arc) + sweep * Math.sin(arc),
        z - foldDepth * Math.sin(arc) + sweep * Math.cos(arc),
      );
      uvs.push((u + 1) * 0.5, t);
      const shade = (1 - 0.43 * t - edge * (0.035 + 0.15 * (1 - lobe)))
        * (pointed ? 0.47 + 0.78 * lobe + 0.24 * (1 - edge) : 1);
      colors.push(shade * (1 - 0.23 * t), shade, shade * (1 - 0.08 * t));
    }
  }

  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const tip = rows * columns;
  positions.push(0.13 * Math.sin(4.6), 1, 1 - curl * 0.14);
  uvs.push(0.5, 1);
  colors.push(0.44, 0.57, 0.52);
  for (let j = 0; j < columns - 1; j++) {
    indices.push(tip - columns + j, tip - columns + j + 1, tip);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Batch continuous blades by the proportion of their length that sweeps over
 * the dome. Each instance still has its own width, length and reach.
 */
function createWillowFoliage(params, skeleton, seed, coreGeometry, draft) {
  const rows = Math.round(18 + 48 * params.quality / 100);
  const rng = new Rng(`${seed}:willow-foliage`);
  const crown = skeleton.crown;
  const anchors = collectWillowAnchors(params, skeleton, rng);
  varyAnchors(anchors, params, crown);
  const sizes = rng.fork('strand-size');

  const azimuth = THREE.MathUtils.degToRad(params.sunAzimuth);
  const elevation = THREE.MathUtils.degToRad(params.sunElevation);
  const sunDirection = new THREE.Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  ).normalize();

  const texture = createConiferBladeTexture();
  const uniforms = [];
  const material = createFollicleMaterial(params, uniforms, texture);

  const capShares = [0.23, 0.39, 0.56, 0.78];
  const groups = new Map();
  const coverageRng = rng.fork('blade-coverage');
  for (const anchor of anchors) {
    const curl = coverageRng.float() * 100 < params.leafCurlApply ? params.leafCurl : 0;
    const fold = coverageRng.float() * 100 < params.leafFoldApply ? params.leafFold : 0;
    anchor.width *= 1 + sizes.range(-0.48, 0.48) * params.sizeVariation / 100;
    if (anchor.hidden) continue;
    const key = `${anchor.capProfile}:${curl}:${fold}`;
    if (!groups.has(key)) groups.set(key, { capShare: capShares[anchor.capProfile], curl, fold, entries: [] });
    groups.get(key).entries.push(anchor);
  }

  const meshes = [];
  if (!groups.size) {
    material.dispose();
    texture.dispose();
    return bareFoliage();
  }
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const region = Math.max(0.001, crown.crownTop - crown.crownBottom);
  let vertices = 0;
  let triangles = 0;

  for (const { capShare, curl, fold, entries } of groups.values()) {
    const geometry = createWillowStrandBlade(capShare, rows, curl, fold, params.strandProfile === 'pointed');
    if (params.species === 'fantasy') {
      // The veil narrows into bright ribbons below each shoulder.
      const { position, color, uv } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const t = uv.getY(i);
        const tail = THREE.MathUtils.smoothstep(t, capShare * 0.6, 1);
        position.setX(i, position.getX(i) * (1 - 0.58 * tail));
        const brightness = 1 + tail ** 2 * 6;
        color.setXYZ(i, color.getX(i) * brightness, color.getY(i) * brightness, color.getZ(i) * brightness);
      }
      geometry.computeVertexNormals();
    }
    tintTips(geometry, params.leafGradient);
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    mesh.name = `willow-blades-${meshes.length}`;
    mesh.frustumCulled = false;
    meshes.push(mesh);

    for (const [instance, anchor] of entries.entries()) {
      dummy.position.copy(anchor.position);
      // Local +Y falls toward the ground; local +Z points away from the dome.
      dummy.rotation.set(0, Math.PI * 0.5 - anchor.angle, Math.PI, 'YXZ');
      dummy.scale.set(anchor.width, anchor.height, anchor.radius);
      dummy.updateMatrix();
      mesh.setMatrixAt(instance, dummy.matrix);

      const heightFactor = clamp((anchor.position.y - crown.crownBottom) / region, 0, 1);
      const sunlit = anchor.normal.dot(sunDirection) * 0.5 + 0.5;
      const exposure = clamp(
        0.5 + (heightFactor * 0.32 + sunlit * 0.52 + anchor.exposureOffset - 0.32)
          * (1 + params.leafContrast * 0.7),
        0, 1,
      );
      const hue = leafHue(params, exposure, anchor.hueShift);
      const saturation = clamp(params.leafSaturation * 0.82, 0.25, 1);
      const lightness = params.species === 'fantasy' ? 0.17 + exposure * 0.48 : 0.125 + exposure * 0.36;
      color.setHSL(THREE.MathUtils.euclideanModulo(hue, 360) / 360, saturation, lightness, THREE.SRGBColorSpace);
      mesh.setColorAt(instance, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    vertices += geometry.getAttribute('position').count * mesh.count;
    triangles += geometry.index.count / 3 * mesh.count;
  }

  const leafGroup = new THREE.Group();
  leafGroup.name = 'leaves';
  for (const mesh of meshes) leafGroup.add(mesh);

  const core = params.canopyGaps ? null
    : coreGeometry ? wrapCore(coreGeometry, seed, params) : createCrownCore(crown, seed, null, params, 0.65, draft);
  return {
    mesh: leafGroup,
    meshes,
    core,
    material,
    texture,
    geometry: meshes[0]?.geometry ?? null,
    vertices,
    triangles,
    uniforms,
    leafCount: meshes.reduce((sum, mesh) => sum + mesh.count, 0),
    rosetteCount: 0,
    anchors,
  };
}

function makeBasis(normal) {
  const n = normal.clone().normalize();
  const helper = Math.abs(n.y) > 0.92 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const t = new THREE.Vector3().crossVectors(helper, n).normalize();
  const b = new THREE.Vector3().crossVectors(n, t).normalize();
  return { n, t, b };
}

function leafHue(params, exposure, variation) {
  if (params.species === 'fantasy') return params.canopyHue + (1 - exposure) * 17 + variation;
  const base = params.leafHue < 0 ? 78 + params.leafHue * 80 : 78 + params.leafHue * 36;
  return base + (1 - exposure) * 16 + variation;
}

function createFollicleMaterial(params, uniforms, map, twigWind = null) {
  const leafMaterial = new THREE.MeshLambertMaterial({
    map,
    alphaTest: 0.45,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const windUniforms = {
    uTime: { value: 0 },
    uWind: { value: params.wind },
    uGust: { value: 0 },
  };
  uniforms.push(windUniforms);

  const grayPreview = () => !leafMaterial.vertexColors && !leafMaterial.wireframe;
  leafMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;
    shader.uniforms.uGust = windUniforms.uGust;
    if (twigWind) shader.uniforms.uSwayScale = twigWind.uSwayScale;

    // Three.js still multiplies by instanceColor when vertexColors is off.
    // Keep the map's alpha cutout, but use only the clay tint for Gray preview.
    if (grayPreview()) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.rgb = diffuse;',
      );
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWind;
        uniform float uGust;
        ${twigWind ? woodWindGLSL : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          ${twigWind ? `
          vec3 tip = instanceMatrix[3].xyz;
          float top = uSwayScale / 0.0085;
          float height = pow(clamp((tip.y - 0.05) / (top * 0.92), 0.0, 1.0), 2.2);
          float reach = 0.85 + 0.15 * clamp(length(tip.xz) / (top * 0.32), 0.0, 1.0);
          transformed += inverse(mat3(instanceMatrix)) * woodOffset(tip, height * reach);` : ''}
          float swayPhase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].y * 2.3 + instanceMatrix[3].z * 1.1;
          float bendAmount = clamp(position.y * 1.42, 0.0, 1.0);
          bendAmount *= bendAmount;
          float sway = sin(uTime * 1.9 + swayPhase) * 0.075 + sin(uTime * 3.3 + swayPhase * 1.7) * 0.034;
          sway *= uWind;
          sway += sin(uTime * 7.3 + swayPhase * 2.1) * uGust * 0.1;
          transformed.x += sway * bendAmount;
          transformed.z += cos(uTime * 1.4 + swayPhase * 1.3) * uWind * 0.038 * bendAmount;
        #endif`,
      );
  };

  leafMaterial.customProgramCacheKey = () => `tree-leaf-wind-v2:${grayPreview()}:${!!twigWind}`;
  return leafMaterial;
}

// Each pad is a stack of overlapping radial fans. Sample whole rings before
// tessellating so quality changes never move a blade or change the silhouette.
function layeredFans(anchors, skeleton, p, rng) {
  const tropical = ['tropical', 'mangrove'].includes(p.species);
  const baobab = p.species === 'baobab';
  const pads = baobab ? skeleton.tips.map(tip => ({
    center: tip.position, radii: new THREE.Vector3(0.84, 0.36, 0.75).multiplyScalar(p.crownWidth / 6.25),
  })) : skeleton.crown.clusters;
  for (const [cluster, pad] of pads.entries()) {
    const stream = rng.fork(cluster);
    if (baobab && stream.float() * 100 >= p.leafCover) continue;
    const { center, radii } = pad;
    const layers = 4;
    const phase = stream.range(0, TAU);
    for (let j = 0; j < layers; j++) {
      const t = j / (layers - 1);
      const ring = 0.025 + t * (tropical ? 0.5 : 0.67);
      const count = Math.max(5, Math.round((1.08 + 1.62 * t) * p.rosetteLeaves * Math.sqrt(p.leafDensity)));
      for (let i = 0; i < count; i++) {
        const angle = phase + TAU * (i + j * 0.51 + stream.range(-0.14, 0.14)) / count;
        const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
        const position = dir.clone().multiply(radii).multiplyScalar(ring).add(center);
        position.y += radii.y * ((tropical ? 0.83 : 1.02) - 0.86 * t ** 1.4 + stream.range(-0.08, 0.08));
        const flow = dir.clone();
        flow.y = (tropical ? 0.03 : -0.06) - t * (tropical ? 0.8 : 0.42);
        const normal = new THREE.Vector3(-dir.x * flow.y, 1, -dir.z * flow.y).normalize();
        const length = radii.x * (tropical ? 0.88 : 0.55) * stream.range(0.89, 1.1);
        anchors.push({
          position, normal, flow: flow.normalize(), size: length / LEAF_LENGTH, kind: 'cluster', leafCount: 1,
          cluster, exposureOffset: 0.01 - t * 0.24, hueShift: stream.range(-5, 5),
        });
      }
    }
  }
}

function bareFoliage() {
  return {
    mesh: new THREE.Group(), meshes: [], core: null, material: null, anchors: [],
    vertices: 0, triangles: 0, uniforms: [], leafCount: 0, rosetteCount: 0,
  };
}

export function createFoliage(params, skeleton, seed, bark, climate, coreGeometry, draft) {
  if (climate?.keep === 0 || skeleton.species === 'cactus' || skeleton.cap) return bareFoliage();
  if (skeleton.species === 'palm') return createPalmFoliage(params, skeleton, seed, bark);
  // Willow has its own mesh family: continuous hanging ribbons plus roof
  // shingles. It shares only the material, wind, and core helpers.
  if (skeleton.weeping) return createWillowFoliage(params, skeleton, seed, coreGeometry, draft);
  const leafRows = skeleton.needles
    ? Math.round(3 + 6 * params.quality / 100)
    : Math.round(2 + 5 * params.quality / 100);
  const savanna = skeleton.species === 'savanna';
  const deadwood = skeleton.species === 'deadwood';
  const tropical = skeleton.species === 'tropical' || skeleton.species === 'mangrove';
  const bamboo = skeleton.species === 'bamboo';
  const baobab = skeleton.species === 'baobab';
  const bonsai = skeleton.species === 'bonsai';
  const attached = deadwood || bamboo || baobab;
  const orchard = skeleton.species === 'flowering' || skeleton.species === 'fruit';
  const rng = new Rng(attached || savanna || tropical || bonsai || orchard ? `${seed}:${skeleton.species}-foliage` : `${seed}:foliage`);
  const noise = createNoise(`${seed}:foliage-noise`);
  const crown = skeleton.crown;
  const azimuth = THREE.MathUtils.degToRad(params.sunAzimuth);
  const elevation = THREE.MathUtils.degToRad(params.sunElevation);
  const sunDirection = new THREE.Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  ).normalize();

  const totalRosettes = Math.max(48, Math.round(BASE_ROSETTES * params.leafDensity));

  // Coverage is the share of leaves that receive a deformation. The per-leaf
  // decision comes from the stateless noise field, not the rng stream, so
  // changing coverage never reshuffles the rest of the foliage layout.
  const coverage = {
    droop: clamp((params.leafDroopApply ?? 100) / 100, 0, 1),
    curl: clamp((params.leafCurlApply ?? 100) / 100, 0, 1),
    fold: clamp((params.leafFoldApply ?? 100) / 100, 0, 1),
    alignment: clamp((params.leafAlignmentApply ?? 100) / 100, 0, 1),
    gravity: clamp((params.leafGravityApply ?? 100) / 100, 0, 1),
  };
  // A small integer hash keeps the split uniform and independent per setting.
  // It is seeded once so different trees vary, but it never touches the rng
  // stream that lays out the foliage.
  const coverageSeed = hashString(`${seed}:foliage-coverage`);
  const coverageHash = (leafIndex, salt) => {
    let h = (coverageSeed + Math.imul(leafIndex + 1, 0x9e3779b1) + Math.imul(salt, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const SALT = { droop: 1, curl: 2, fold: 3, alignment: 4, gravity: 5 };
  const covers = (leafIndex, salt, amount) => {
    if (amount >= 1) return true;
    if (amount <= 0) return false;
    return coverageHash(leafIndex, salt) < amount;
  };

  const anchors = [];
  const fork = skeleton.trunk.fork;

  const layered = params.leafLayout === 'layers' && (baobab || savanna || bonsai || tropical);
  const horizontal = params.canopyGradient === 'horizontal' && params.species === 'fantasy';
  if (layered) {
    layeredFans(anchors, skeleton, params, rng.fork('layers'));
  } else if (bamboo) {
    bambooAnchors(anchors, skeleton, params, rng.fork('sprays'));
  } else if (baobab) {
    baobabAnchors(anchors, skeleton, params, rng.fork('tufts'));
  } else if (deadwood) {
    // Rank viable twig tips independently of leaf shape and mesh quality.
    const buds = rng.fork('buds');
    const sites = skeleton.tips.filter((tip) => !tip.broken)
      .map((tip) => ({ tip, rank: buds.float() })).sort((a, b) => a.rank - b.rank);
    const count = Math.ceil(sites.length * params.budCover);
    for (const { tip } of sites.slice(0, count)) {
      anchors.push({
        position: tip.position, normal: tip.direction, size: buds.range(0.62, 0.93),
        leafCount: Math.round(params.rosetteLeaves), kind: 'tip',
        exposureOffset: 0.12, hueShift: buds.range(-6, 6),
      });
    }
    if (!anchors.length) return bareFoliage();
  } else if (skeleton.needles) {
    collectConiferAnchors(anchors, params, skeleton, crown, rng);
  } else {
  const rayDirection = new THREE.Vector3();
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();

  // Rosettes are placed on individual lobes, then culled where that lobe is
  // buried inside a neighbour. Sampling the union instead paints a continuous
  // shell; sampling exposed caps leaves real seams, so each cluster reads as
  // its own rounded mass with dark crevices between them.
  for (const [clusterIndex, cluster] of crown.clusters.entries()) {
    const entries = cluster.lobes.map((lobe) => ({
      lobe,
      area: lobe.radii.x * lobe.radii.y + lobe.radii.y * lobe.radii.z + lobe.radii.z * lobe.radii.x,
    }));
    const clusterArea = entries.reduce((sum, entry) => sum + entry.area, 0);
    const share = Math.max(10, Math.round((totalRosettes * clusterArea) / crown.totalLobeArea));
    const attempts = Math.round(share * 1.9);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const phase = cluster.phase + rng.range(0, TAU);
    const clusterTint = noise.n01(cluster.center.x * 0.37 + 4.1, cluster.center.y * 0.37, cluster.center.z * 0.37);
    const frontness = clamp(cluster.center.z / (crown.halfW * 0.8), -1, 1);
    const clusterExposure = frontness * 0.07 + (cluster.center.y - crown.center.y) / (crown.halfH * 2) * 0.08;

    for (let i = 0; i < attempts; i++) {
      // Pick one lobe, weighted by surface area.
      let pick = rng.float() * clusterArea;
      let selected = entries[entries.length - 1].lobe;
      for (const entry of entries) {
        pick -= entry.area;
        if (pick <= 0) {
          selected = entry.lobe;
          break;
        }
      }

      const y = 1 - ((i + 0.5) / attempts) * 2;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = i * goldenAngle + phase;
      rayDirection
        .set(
          Math.cos(angle) * ring + rng.range(-0.05, 0.05),
          y + rng.range(-0.04, 0.04),
          Math.sin(angle) * ring + rng.range(-0.05, 0.05),
        )
        .normalize();

      point.set(
        selected.center.x + rayDirection.x * selected.radii.x,
        selected.center.y + rayDirection.y * selected.radii.y,
        selected.center.z + rayDirection.z * selected.radii.z,
      );
      normal.set(
        (point.x - selected.center.x) / (selected.radii.x * selected.radii.x),
        (point.y - selected.center.y) / (selected.radii.y * selected.radii.y),
        (point.z - selected.center.z) / (selected.radii.z * selected.radii.z),
      ).normalize();

      // Reject the buried part of the lobe, including where neighbouring
      // lobes of the same cluster swallow it.
      if (isBuried(crown, cluster, selected, point)) continue;

      // Keep a window open in front of the fork. The limbs then read against
      // the shaded back of the canopy instead of disappearing into a green
      // wall, which is the strongest structural cue in the reference.
      if (!tropical && !bonsai && !(params.crownLayout === 'rings' && orchard) && point.z > 0.15 && normal.z > 0.05) {
        const fx = (point.x - fork.x) / 0.92;
        const fy = (point.y - (fork.y + 0.6)) / 0.92;
        if (fx * fx + fy * fy < 1) continue;
      }

      const lump = noise.fbm(
        point.x * 0.85 + cluster.phase,
        point.y * 0.85,
        point.z * 0.85,
        2,
      );
      point.addScaledVector(normal, 0.012 + params.scallop * lump * 0.05);

      let crowd = 0;
      for (const other of crown.clusters) {
        const ownCluster = other === cluster;
        for (const lobe of other.lobes) {
          if (lobe === selected) continue;
          const dx = (point.x - lobe.center.x) / lobe.radii.x;
          const dy = (point.y - lobe.center.y) / lobe.radii.y;
          const dz = (point.z - lobe.center.z) / lobe.radii.z;
          const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const reach = ownCluster ? 1.2 : 1.35;
          if (distance < reach) crowd = Math.max(crowd, 1 - distance / reach);
        }
      }

      const size =
        (0.84 + noise.n01(point.x * 0.72, point.y * 0.72, point.z * 0.72) * 0.28) *
        rng.range(0.88, 1.12);
      const leafCount = clamp(Math.round(params.rosetteLeaves + rng.int(-1, 1)), 4, 14);
      // Each clump gets its own light gradient: bright crown, shaded underside.
      // This is what makes stacked leaf masses read as separate balls.
      const localY = clamp((point.y - cluster.center.y) / Math.max(0.001, cluster.radii.y), -1.2, 1.2);

      anchors.push({
        position: point.clone(),
        normal: normal.clone(),
        size,
        leafCount,
        kind: 'cluster',
        cluster: clusterIndex,
        exposureOffset: -crowd * 0.3 + clusterExposure + (clusterTint - 0.5) * 0.14 + localY * 0.15,
        hueShift: (clusterTint - 0.5) * 18 + rng.range(-3.5, 3.5),
      });
    }
  }
  }

  // A second, sparser layer of rosettes sits at the outer branch tips. Real
  // trees put their youngest, brightest leaves there, and these stars give the
  // canopy its characteristic sprigged silhouette.
  // Savanna twigs terminate inside pads. Extra tip stars break the flat skyline.
  const tips = skeleton.needles || savanna || bonsai || attached || layered ? [] : skeleton.tips ?? [];
  for (const tip of tips) {
    const outward = tip.position.clone().sub(crown.center);
    const distance = outward.length();
    if (distance < crown.halfW * 0.66) continue;
    if (tip.position.y < crown.crownBottom + 0.35) continue;

    const normal = tip.direction.clone();
    normal.y += 0.4;
    normal.normalize();
    const position = tip.position.clone().addScaledVector(normal, 0.05);
    if (position.z > 0.15 && normal.z > 0.05) {
      const fx = (position.x - fork.x) / 0.92;
      const fy = (position.y - (fork.y + 0.6)) / 0.92;
      if (fx * fx + fy * fy < 1) continue;
    }
    const size = rng.range(1.05, 1.3);
    const leafCount = clamp(Math.round(params.rosetteLeaves * 0.8 + rng.int(-1, 1)), 4, 10);

    anchors.push({
      position,
      normal,
      size,
      leafCount,
      kind: 'tip',
      exposureOffset: 0.14,
      hueShift: rng.range(-5, 5),
    });
  }

  // Extra tip sprays use a separate stream and follow the twig inward.
  if (params.tipDensity > 100 && tips.length) {
    const extra = rng.fork('extra-tips');
    const originalCount = anchors.length;
    for (let i = 0; i < originalCount; i++) {
      const anchor = anchors[i];
      if (anchor.kind !== 'tip' || !extra.chance(params.tipDensity / 100 - 1)) continue;
      const position = anchor.position.clone().addScaledVector(anchor.normal, -0.19);
      anchors.push({ ...anchor, position, size: anchor.size * 0.84 });
    }
  }
  varyAnchors(anchors, params, crown);
  let rosetteCount = 0;
  let totalLeaves = 0;
  const sizes = rng.fork('blade-size');
  const variantCounts = [0, 0, 0, 0];
  let leafIndex = 0;
  for (const anchor of anchors) {
    if (anchor.hidden) {
      leafIndex += anchor.leafCount;
      continue;
    }
    rosetteCount++;
    totalLeaves += anchor.leafCount;
    for (let k = 0; k < anchor.leafCount; k++, leafIndex++) {
      const variant =
        (covers(leafIndex, SALT.curl, coverage.curl) ? 1 : 0) |
        (covers(leafIndex, SALT.fold, coverage.fold) ? 2 : 0);
      variantCounts[variant] += 1;
    }
  }
  if (!totalLeaves) return bareFoliage();

  const leafTexture = skeleton.needles ? createConiferBladeTexture() : createLeafTexture(params);
  const uniforms = [];
  const material = createFollicleMaterial(params, uniforms, leafTexture, attached ? bark.wind : null);

  // Curl and fold live in the blade geometry, so leaves are grouped into four
  // shape variants: neither, curl only, fold only, and both. Leaves are dealt
  // into the variants by the coverage hashes above. Conifers use the sculpted
  // strap blade instead of the flat card, with a slightly different arc per
  // variant so the canopy does not look stamped.
  const leafGeometries = [0, 1, 2, 3].map((variant) => {
    const curlBit = (variant & 1) !== 0;
    const foldBit = (variant & 2) !== 0;
    if (skeleton.needles) {
      return createConiferBlade(leafRows, curlBit ? 1.05 : 0.85, foldBit ? 0.032 : 0.02);
    }
    const curl = curlBit ? params.leafCurl : 0;
    const fold = foldBit ? params.leafFold : 0;
    return createLeafGeometry(leafRows, curl, fold);
  });
  const meshes = [];
  const slots = [];
  for (let variant = 0; variant < 4; variant++) {
    const count = variantCounts[variant];
    if (count === 0) {
      leafGeometries[variant].dispose();
      leafGeometries[variant] = null;
      slots[variant] = null;
      continue;
    }
    tintTips(leafGeometries[variant], params.leafGradient);
    const variantMesh = new THREE.InstancedMesh(leafGeometries[variant], material, count);
    variantMesh.name = `leaves-${variant}`;
    variantMesh.castShadow = false;
    variantMesh.receiveShadow = false;
    variantMesh.frustumCulled = false;
    meshes.push(variantMesh);
    slots[variant] = { mesh: variantMesh, next: 0 };
  }

  const transform = new THREE.Matrix4();
  const tangential = new THREE.Vector3();
  const region = Math.max(0.001, crown.crownTop - crown.crownBottom);
  const color = new THREE.Color();
  const basisMatrix = new THREE.Matrix4();
  const xAxis = new THREE.Vector3();
  const zAxis = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const face = new THREE.Vector3();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  // Leaf alignment blends each rosette's fan from its own lobe normal (0) to a
  // single smoothed crown-shell normal (1). The small orientation jitters are
  // relaxed toward the tidy end so the canopy reads as combed rather than
  // speckled.
  const alignment = clamp(params.leafAlignment ?? 0, 0, 1);
  const gravity = clamp(params.leafGravity ?? 0, 0, 1);
  const alignedChaos = 1 - alignment * 0.9;
  const radialNormal = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  let index = 0;

  for (const anchor of anchors) {
    const fan = (tropical || bonsai) && crown.clusters[anchor.cluster];
    radialNormal.copy(anchor.position).sub(fan ? fan.center : crown.center);
    if (savanna) radialNormal.y *= crown.halfW / crown.halfH;
    if (bonsai) radialNormal.y *= fan.radii.x / fan.radii.y;
    if (radialNormal.lengthSq() < 1e-6) radialNormal.copy(anchor.normal);
    else radialNormal.normalize();
    // Straight-up leaves would present only their shaded backs at the top of
    // the crown, so keep some of the lobe tilt there; the flanks can fully
    // follow the smooth shell. The 0.9 cap keeps a little clump character at
    // the tidy end instead of turning the crown into a perfect topiary ball.
    const follow = alignment * 0.9 * (1 - clamp(radialNormal.y, 0, 1) * 0.65);
    const shellNormal = anchor.normal.clone().lerp(radialNormal, layered ? follow * 0.18 : follow).normalize();
    const shellBasis = makeBasis(shellNormal);
    const ownBasis = makeBasis(anchor.normal);
    const rosetteScale = params.leafSize * anchor.size;

    for (let k = 0; k < anchor.leafCount; k++) {
      const aligned = !bamboo && covers(index, SALT.alignment, coverage.alignment);
      const { n, t, b } = aligned ? shellBasis : ownBasis;
      // Conifer blades keep a tighter fan than broadleaf rosettes so the tier
      // reads as one wrapped surface instead of a spiky starburst.
      const chaos = aligned ? alignedChaos : anchor.kind === 'needle' ? 0.7 : 1;
      const droop = covers(index, SALT.droop, coverage.droop) ? params.leafDroop : 0;
      const gravityHere = covers(index, SALT.gravity, coverage.gravity) ? gravity : 0;
      const variant =
        (covers(index, SALT.curl, coverage.curl) ? 1 : 0) |
        (covers(index, SALT.fold, coverage.fold) ? 2 : 0);
      const azimuth = (k / anchor.leafCount) * TAU + rng.range(-0.18, 0.18) * chaos;
      tangential.set(0, 0, 0)
        .addScaledVector(t, Math.cos(azimuth))
        .addScaledVector(b, Math.sin(azimuth));

      // The star lies against the surface but lifts its tips away, so leaves
      // read as a rosette from the side instead of a painted-on decal. Conifer
      // blades skip the star: they follow the anchor's downward flow, with only
      // a small sideways fan, so each tier cascades like the reference.
      if (bamboo) {
        // Distribute the blades across a fan with independent tip heights.
        const angle = ((k + 0.5) / anchor.leafCount - 0.5) * 1.76 + rng.range(-0.1, 0.1);
        direction.copy(anchor.flow).applyAxisAngle(n, angle);
        direction.y += rng.range(-0.21, 0.24);
        direction.normalize();
      } else if (anchor.flow) {
        direction
          .copy(anchor.flow)
          .applyAxisAngle(n, rng.range(-0.42, 0.42) * chaos)
          .normalize();
      } else {
        const lift = 0.16;
        const liftSpread = 0.3;
        direction
          .copy(tangential)
          .multiplyScalar(1 + (rng.range(0.82, 1.03) - 1) * chaos)
          .addScaledVector(n, lift + rng.range(0, liftSpread) * chaos)
          .normalize();
      }
      direction.y -= droop * (anchor.flow ? 0.18 : 0.4 + rng.range(-0.22, 0.22) * chaos) * 0.64;
      direction.normalize();

      // Gravity blends the blade's length axis toward hanging straight down.
      // Only the base-to-tip direction rotates, so the stem stays pinned to the
      // branch. The jitter is hashed from the leaf index so moving the slider
      // changes only the sag, never the rest of the foliage layout.
      if (gravityHere > 0) {
        const sagJitter = 0.85 + noise.n01(index * 0.731, anchor.position.x * 3.1, anchor.position.z * 3.1) * 0.3;
        direction.lerp(down, gravityHere * 0.55 * sagJitter).normalize();
      }

      face.copy(n).addScaledVector(direction, -n.dot(direction));
      if (face.lengthSq() < 1e-5) face.copy(b);
      face.normalize();
      // A little roll keeps the rosette from looking stamped on, while still
      // presenting each blade's broad face outward. Conifer blades stay much
      // flatter so they lie against the tier as one wrapped surface.
      const roll = (anchor.kind === 'needle' ? 0.12 : 0.45) * chaos;
      face.applyAxisAngle(direction, rng.range(-roll, roll));

      xAxis.crossVectors(direction, face).normalize();
      zAxis.crossVectors(xAxis, direction).normalize();
      basisMatrix.makeBasis(xAxis, direction, zAxis);
      quaternion.setFromRotationMatrix(basisMatrix);

      position.copy(anchor.position);
      if (!attached && !layered) {
        position.addScaledVector(tangential, rng.range(0.02, 0.09) * rosetteScale)
          .addScaledVector(n, rng.range(0.015, 0.05) * rosetteScale + 0.012)
          .addScaledVector(direction, rng.range(0, 0.05));
        position.y -= rng.range(0, 0.04) * droop;
      }

      const variation = params.sizeVariation ? 1 + sizes.range(-0.58, 0.58) * params.sizeVariation / 100 : 1;
      const leafScale = rosetteScale * rng.range(0.92, 1.08) * variation;
      scale.set(leafScale * rng.range(0.9, 1.1), leafScale * rng.range(0.94, 1.08), leafScale);
      if (layered) scale.x *= tropical ? 0.78 : 0.86;
      else if (tropical) scale.multiplyScalar(1.15);
      else if (bonsai) scale.multiplyScalar(0.56);
      if (bamboo) scale.x *= params.bladeWidth / 100;

      // Sunlight falls on the top and on the upper-left face of the crown;
      // leaves deeper inside stay a richer, darker green.
      const heightFactor = clamp((position.y - crown.crownBottom) / region, 0, 1);
      const upward = clamp(n.y * 0.8 + 0.2, 0, 1);
      const sunlit = clamp(n.dot(sunDirection) * 0.5 + 0.5, 0, 1);

      let exposure = clamp(
        0.16 + heightFactor * 0.34 + upward * 0.12 + sunlit * 0.44 + rng.range(-0.05, 0.06) + anchor.exposureOffset,
        0,
        1,
      );
      exposure = clamp(0.5 + (exposure - 0.5) * (1.0 + params.leafContrast * 0.85), 0, 1);

      let hue = leafHue(params, exposure, anchor.hueShift + rng.range(-3, 3));
      if (horizontal) {
        const side = (position.x - crown.center.x) / crown.halfW;
        hue = params.canopyHue + side * params.clusterColor + anchor.hueShift * 0.38 + (0.55 - exposure) * 42;
      }
      const saturation = clamp(params.leafSaturation * (0.76 + exposure * 0.18) * rng.range(0.96, 1.04), 0.25, 1.15);
      // Conifer blades sit tight, so a near-black floor turns the boughs into
      // dark spikes. Lift their minimum lightness slightly.
      const lightnessFloor = anchor.kind === 'needle' ? 0.15 : 0.13;
      const lightness = clamp(lightnessFloor + Math.pow(exposure, 1.12) * 0.42 + rng.range(-0.015, 0.02), 0.12, 0.52);
      color.setHSL((((hue % 360) + 360) % 360) / 360, saturation, lightness, THREE.SRGBColorSpace);
      if (params.needleProfile === 'tapered' && skeleton.needles) color.multiplyScalar(0.63 + heightFactor * 0.19);
      if (horizontal) {
        color.lerp(pastel, (0.18 + 0.18 * exposure) * (1 - params.leafSaturation));
      }
      if (!anchor.hidden) {
        const slot = slots[variant];
        const instance = slot.next++;
        slot.mesh.setMatrixAt(instance, transform.compose(position, quaternion, scale));
        slot.mesh.setColorAt(instance, color);
      }

      index += 1;
    }
  }

  for (const variantMesh of meshes) {
    variantMesh.instanceMatrix.needsUpdate = true;
    if (variantMesh.instanceColor) variantMesh.instanceColor.needsUpdate = true;
  }

  const leafGroup = new THREE.Group();
  leafGroup.name = 'leaves';
  for (const variantMesh of meshes) leafGroup.add(variantMesh);

  let leafTriangles = 0;
  let leafVertices = 0;
  for (const variantMesh of meshes) {
    const variantGeometry = variantMesh.geometry;
    const vertexCount = variantGeometry.getAttribute('position').count;
    const triangleCount = (variantGeometry.index ? variantGeometry.index.count : vertexCount) / 3;
    leafTriangles += triangleCount * variantMesh.count;
    leafVertices += vertexCount * variantMesh.count;
  }

  const core = attached || params.canopyGaps ? null : skeleton.needles
    ? createConiferCore(skeleton, seed, params)
    : coreGeometry ? wrapCore(coreGeometry, seed, params) : createCrownCore(crown, seed, bonsai ? null : fork, params, layered ? 0.69 : 0.95, draft);

  return {
    mesh: leafGroup,
    meshes,
    core,
    material,
    texture: leafTexture,
    geometry: meshes[0]?.geometry ?? null,
    vertices: leafVertices,
    triangles: leafTriangles,
    uniforms,
    leafCount: totalLeaves,
    rosetteCount,
    anchors,
  };
}

/**
 * Dark, opaque foliage texture for the inner core. It is intentionally low
 * contrast: when a seam opens between clusters, the gap should read as shaded
 * leaves rather than a flat hole.
 */
function createCanopyTexture(seed, params) {
  const key = JSON.stringify([seed, params.leafHue, params.leafSaturation, params.species, params.canopyHue]);
  if (canopyPaint?.key !== key) canopyPaint = { key, canvas: paintCanopy(seed, params) };
  const texture = paintedTexture(canopyPaint.canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
}

function paintCanopy(seed, params) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = new Rng(`${seed}:canopy-texture`);

  // Match the painted interior leaves to the season. A green shell behind an
  // autumn crown leaks green flecks through the gaps.
  const baseHue = leafHue(params, 0.55, 0);
  const saturation = clamp(params.leafSaturation, 0.3, 1) * 100;

  // Near-black base so the gaps stay dark, then big, overlapping painted
  // leaves so the shell reads as shadowed foliage instead of flat plastic.
  ctx.fillStyle = `hsl(${baseHue}, ${Math.round(saturation * 0.5)}%, 8%)`;
  ctx.fillRect(0, 0, size, size);

  const leaf = (length) => {
    const width = length * rng.range(0.34, 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -length * 0.5);
    ctx.quadraticCurveTo(width, -length * 0.05, 0, length * 0.5);
    ctx.quadraticCurveTo(-width, -length * 0.05, 0, -length * 0.5);
  };

  // Shadow layer: large dark clumps that break up the base colour.
  for (let i = 0; i < 90; i++) {
    ctx.save();
    ctx.translate(rng.range(-24, size + 24), rng.range(-24, size + 24));
    ctx.rotate(rng.range(0, TAU));
    leaf(rng.range(52, 110));
    ctx.fillStyle = `hsla(${baseHue + rng.range(-12, 12)}, ${saturation * rng.range(0.5, 0.8)}%, ${rng.range(9, 18)}%, ${rng.range(0.5, 0.9)})`;
    ctx.fill();
    ctx.restore();
  }

  // Lit layer: slightly smaller, brighter leaves scattered over the shadows.
  for (let i = 0; i < 150; i++) {
    ctx.save();
    ctx.translate(rng.range(-24, size + 24), rng.range(-24, size + 24));
    ctx.rotate(rng.range(0, TAU));
    leaf(rng.range(34, 74));
    ctx.fillStyle = `hsla(${baseHue + rng.range(-15, 15)}, ${saturation * rng.range(0.7, 1.05)}%, ${rng.range(18, 34)}%, ${rng.range(0.35, 0.8)})`;
    ctx.fill();
    ctx.restore();
  }

  // A few bright tips catch the studio key light and sell the leaf shapes.
  for (let i = 0; i < 42; i++) {
    ctx.save();
    ctx.translate(rng.range(0, size), rng.range(0, size));
    ctx.rotate(rng.range(0, TAU));
    leaf(rng.range(26, 52));
    ctx.fillStyle = `hsla(${baseHue + rng.range(-8, 8)}, ${saturation * rng.range(0.85, 1.15)}%, ${rng.range(32, 46)}%, ${rng.range(0.3, 0.6)})`;
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

/**
 * A dark, slightly shrunken shell inside the leaf clusters. It never pokes
 * through the foliage, but any gap between clumps reads as shaded depth
 * instead of a hole straight through to the backdrop.
 */
function createCrownCore(crown, seed, fork, params, coreScale, draft) {
  const geometries = [];
  const unit = new THREE.IcosahedronGeometry(1, draft ? 0 : 2);
  for (const cluster of crown.clusters) {
    const lobes = params.leafLayout === 'layers' && ['savanna', 'bonsai', 'tropical', 'mangrove'].includes(params.species)
      ? cluster.lobes.slice(0, 1) : cluster.lobes;
    for (const lobe of lobes) {
      const geometry = new THREE.BufferGeometry().copy(unit);
      const matrix = new THREE.Matrix4().makeScale(
        lobe.radii.x * coreScale,
        lobe.radii.y * coreScale,
        lobe.radii.z * coreScale,
      );
      matrix.setPosition(lobe.center);
      geometry.applyMatrix4(matrix);
      geometries.push(geometry);
    }
  }

  unit.dispose();
  const source = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();

  // Lumpy shell: a perfectly smooth hull shows through gaps between clumps as
  // a dark ball. Two noise octaves give it a cauliflower silhouette, and the
  // normals are rebuilt afterwards so the lumps actually shade instead of
  // staying a uniform dark dome.
  const coreNoise = createNoise(`${seed}:crown-core`);
  const corePosition = source.getAttribute('position');
  const coreNormal = source.getAttribute('normal');
  for (let i = 0; i < corePosition.count; i++) {
    const x = corePosition.getX(i);
    const y = corePosition.getY(i);
    const z = corePosition.getZ(i);
    const lump = coreNoise.fbm(x * 1.9 + 5.3, y * 1.9, z * 1.9, 2) * 0.2;
    const detail = coreNoise.fbm(x * 6.1 - 2.7, y * 6.1 + 4.1, z * 6.1, 1) * 0.055;
    const push = (lump + detail) * (params.species === 'bonsai' ? 0.32 : 1);
    corePosition.setXYZ(
      i,
      x + coreNormal.getX(i) * push,
      y + coreNormal.getY(i) * push,
      z + coreNormal.getZ(i) * push,
    );
  }
  corePosition.needsUpdate = true;
  source.computeVertexNormals();

  // Open a matching window in the core around the fork. Without it the leaf
  // gap would reveal a smooth core shell instead of the shaded interior and
  // the limbs behind it.
  let merged = source;
  if (fork) {
    const index = source.index;
    const position = source.getAttribute('position');
    const windowRadius = 0.95;
    const windowY = fork.y + 0.6;
    const kept = [];
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const a = index ? index.getX(i) : i;
      const b = index ? index.getX(i + 1) : i + 1;
      const c = index ? index.getX(i + 2) : i + 2;
      const cx = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
      const cy = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
      const cz = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3;
      const dx = (cx - fork.x) / windowRadius;
      const dy = (cy - windowY) / windowRadius;
      if (cz > 0.02 && dx * dx + dy * dy < 1) continue;
      kept.push(a, b, c);
    }
    if (kept.length !== count) {
      merged = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) {
        const attribute = source.getAttribute(name);
        if (attribute) merged.setAttribute(name, attribute.clone());
      }
      merged.setIndex(kept);
      merged.computeBoundingSphere();
      source.dispose();
    }
  }
  if (merged === source) source.computeBoundingSphere();

  return wrapCore(merged, seed, params);
}

function wrapCore(merged, seed, params) {
  const texture = createCanopyTexture(seed, params);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'crown-core';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return { mesh, material, texture };
}
