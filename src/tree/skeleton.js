import { addSnags } from './age.js';
import { buildRoots } from './roots.js';
import * as THREE from 'three';
import { growSavanna } from './savanna.js';
import { growTropical } from './tropical.js';
import { growBamboo } from './bamboo.js';
import { growBaobab } from './baobab.js';
import { growBonsai } from './bonsai.js';
import { growStilts } from './mangrove.js';
import { growCactus } from './cactus.js';
import { growDeadwood } from './deadwood.js';

const TAU = Math.PI * 2;
const _up = new THREE.Vector3(0, 1, 0);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(min, max, value) {
  const t = clamp((value - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
}

const CROWN_MASS_MAX = 12;

/**
 * Crown masses in normalized crown space, generated as a seeded spiral so the
 * canopy reads the same from every azimuth instead of being a flat billboard.
 * A crown is one top mass plus `count - 1` bodies; the bodies walk down a
 * golden-angle spiral with a dome-shaped radial profile, which packs them
 * evenly around the trunk at every height. Radii are fractions of the crown
 * half-width / full height.
 *
 * Fewer puffs means fewer, larger masses so the canopy still fills out.
 */
function createCrownLayout(count, rng, yaw) {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const body = Math.max(1, count - 1);
  // Stretch the footprint a little per seed: no two trees share a silhouette.
  const stretch = rng.range(0.9, 1.1);
  const masses = [
    {
      x: Math.cos(yaw) * 0.06,
      z: Math.sin(yaw) * 0.06,
      y: 0.87 + rng.range(-0.02, 0.02),
      rx: 0.37 * rng.range(0.94, 1.06),
      ry: 0.22 * rng.range(0.92, 1.08),
      rz: 0.37 * rng.range(0.94, 1.06),
    },
  ];

  const sizeScale = count <= 6 ? 1.26 : count <= 8 ? 1.14 : count <= 10 ? 1.05 : 1;
  for (let i = 0; i < body; i++) {
    const t = (i + 0.5) / body;
    const y = 0.79 - t * 0.61 + rng.range(-0.035, 0.035);
    // Dome profile: widest around the middle, tucked in at the base and crown.
    const profile = Math.sin(Math.PI * clamp((y + 0.06) / 0.98, 0, 1));
    const radial = (0.2 + 0.42 * Math.pow(profile, 0.6)) * rng.range(0.9, 1.08);
    const azimuth = yaw + i * goldenAngle + rng.range(-0.2, 0.2);
    const rx = (0.34 - t * 0.05) * sizeScale * rng.range(0.9, 1.1);
    masses.push({
      x: Math.cos(azimuth) * radial * stretch,
      z: Math.sin(azimuth) * radial,
      y,
      rx,
      ry: (0.2 - t * 0.025) * sizeScale * rng.range(0.92, 1.1),
      rz: rx * rng.range(0.92, 1.08),
    });
  }
  return masses;
}

/** Farthest intersection of a ray with an ellipsoid. */
function rayEllipsoid(origin, direction, ellipsoid) {
  const ox = (origin.x - ellipsoid.center.x) / ellipsoid.radii.x;
  const oy = (origin.y - ellipsoid.center.y) / ellipsoid.radii.y;
  const oz = (origin.z - ellipsoid.center.z) / ellipsoid.radii.z;
  const dx = direction.x / ellipsoid.radii.x;
  const dy = direction.y / ellipsoid.radii.y;
  const dz = direction.z / ellipsoid.radii.z;

  const a = dx * dx + dy * dy + dz * dz;
  const b = 2 * (ox * dx + oy * dy + oz * dz);
  const c = ox * ox + oy * oy + oz * oz - 1;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  return Math.max((-b - root) / (2 * a), (-b + root) / (2 * a));
}

function ellipsoidNormal(ellipsoid, point) {
  return new THREE.Vector3(
    (point.x - ellipsoid.center.x) / (ellipsoid.radii.x * ellipsoid.radii.x),
    (point.y - ellipsoid.center.y) / (ellipsoid.radii.y * ellipsoid.radii.y),
    (point.z - ellipsoid.center.z) / (ellipsoid.radii.z * ellipsoid.radii.z),
  ).normalize();
}

/**
 * Outer surface of one leaf cluster along a ray from its centre. The cluster
 * is an aggregate of overlapping ellipsoids, so the result is a bumpy,
 * cauliflower-like shell rather than a smooth ball.
 */
export function crownClusterSurface(cluster, direction) {
  let bestDistance = -Infinity;
  let bestLobe = null;
  for (const lobe of cluster.lobes) {
    const distance = rayEllipsoid(cluster.center, direction, lobe);
    if (distance !== null && distance > bestDistance) {
      bestDistance = distance;
      bestLobe = lobe;
    }
  }
  if (!bestLobe || bestDistance <= 0) return null;
  const position = cluster.center.clone().addScaledVector(direction, bestDistance);
  return { position, normal: ellipsoidNormal(bestLobe, position) };
}

/** True when a point is buried inside a different crown cluster. */
export function isInsideOtherCluster(crown, cluster, point, margin = 0.96) {
  for (const other of crown.clusters) {
    if (other === cluster) continue;
    const dx = (point.x - other.center.x) / (other.radii.x * margin);
    const dy = (point.y - other.center.y) / (other.radii.y * margin);
    const dz = (point.z - other.center.z) / (other.radii.z * margin);
    if (dx * dx + dy * dy + dz * dz < 1) return true;
  }
  return false;
}

function liftedCrown(params) {
  return params.crownLayout === 'rings' && ['fantasy', 'fruit', 'flowering'].includes(params.species);
}

export function buildCrown(params, rng, noise) {
  const halfW = params.crownWidth * 0.5;
  const height = params.crownHeight;
  // Higher than the fork's surroundings: the side masses hang level with the
  // split, while the centre stays open enough to read the trunk and its forks.
  // Leave room above the fork for pendant sprays and the lower petal rims.
  const crownBottom = liftedCrown(params) && params.species === 'fantasy' ? params.trunkHeight + height * 0.33
    : params.species === 'flowering' || params.species === 'fruit'
    ? params.trunkHeight + Math.min(0.85, params.crownWidth * 0.11)
    : params.trunkHeight - height * 0.12;
  const center = new THREE.Vector3(
    params.lean * height * 0.12 + params.crownSkew * halfW * 0.42,
    crownBottom + height * 0.5,
    0,
  );

  const count = clamp(Math.round(params.puffs), 5, CROWN_MASS_MAX);
  const clusters = [];
  const jitter = 0.03 + params.scallop * 0.045;
  // Each tree gets its own canopy orientation and mass distribution, so a new
  // seed gives a genuinely different silhouette rather than the same tree with
  // more leaves.
  const layout = createCrownLayout(count, rng, rng.range(0, TAU));

  for (let i = 0; i < count; i++) {
    const def = layout[i];
    // Slightly smaller main masses leave room for the satellite lobes to
    // protrude, which is what gives each clump a popcorn silhouette.
    const massScale = 0.82;
    const radii = new THREE.Vector3(
      def.rx * massScale * halfW * (1 + rng.range(-0.09, 0.09)),
      def.ry * massScale * height * (1 + rng.range(-0.09, 0.09)),
      def.rz * massScale * halfW * (1 + rng.range(-0.09, 0.09)),
    );
    const clusterCenter = new THREE.Vector3(
      center.x + (def.x + rng.range(-jitter, jitter)) * halfW,
      crownBottom + (def.y + rng.range(-jitter, jitter) * 0.8) * height,
      (def.z + rng.range(-jitter, jitter)) * halfW,
    );
    const rounded = liftedCrown(params);
    if (rounded) {
      // Stagger two rings of foliage around a central apex.
      const lower = Math.ceil((count - 1) * 0.57);
      const low = i <= lower;
      const angle = (i - 1 + (low ? 0 : 0.45)) * TAU / (low ? lower : count - lower - 1);
      const reach = i === 0 ? 0 : low ? 0.58 : 0.48;
      clusterCenter.x = center.x + reach * halfW * Math.cos(angle) + def.x * jitter;
      clusterCenter.z = reach * halfW * Math.sin(angle) + def.z * jitter;
      clusterCenter.y = crownBottom + height * ((i === 0 ? 0.75 : low ? 0.27 : 0.59) + rng.range(-0.16, 0.16) * params.scallop);
      radii.set(halfW * 0.42, height * 0.28, halfW * 0.4).multiplyScalar(Math.sqrt(9 / count));
    }

    // Primary mass plus smaller satellites pushed toward the outside. The
    // satellites must sit far enough out to break the silhouette (offset plus
    // shrink > 1), otherwise they stay buried inside the parent ellipsoid.
    const lobes = [{ center: clusterCenter.clone(), radii: radii.clone() }];
    const satellites = 2 + (params.scallop > 0.7 ? 1 : 0);
    for (let s = 0; s < satellites; s++) {
      const azimuth = rng.range(0, TAU);
      const elevation = rng.range(-0.8, 0.85);
      const horizontal = Math.sqrt(Math.max(0, 1 - elevation * elevation));
      const direction = new THREE.Vector3(
        Math.cos(azimuth) * horizontal,
        elevation,
        Math.sin(azimuth) * horizontal,
      );
      const offset = rng.range(0.74, 0.94) * (rounded ? 0.68 : 1);
      const shrink = rng.range(0.56, 0.72) * (0.9 + params.scallop * 0.2);
      lobes.push({
        center: new THREE.Vector3(
          clusterCenter.x + direction.x * radii.x * offset,
          clusterCenter.y + direction.y * radii.y * offset,
          clusterCenter.z + direction.z * radii.z * offset,
        ),
        radii: radii.clone().multiplyScalar(shrink),
      });
    }

    clusters.push({
      center: clusterCenter,
      radii,
      lobes,
      phase: rng.range(0, 100),
      weight: radii.x * radii.y + radii.y * radii.z + radii.z * radii.x,
    });
  }

  return measureCrown(params, center, clusters, crownBottom);
}

function measureCrown(params, center, clusters, crownBottom) {
  const height = params.crownHeight;
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  let maxZ = 0;
  let totalLobeArea = 0;
  for (const cluster of clusters) {
    cluster.weight = 0;
    for (const lobe of cluster.lobes) {
      const area =
        lobe.radii.x * lobe.radii.y + lobe.radii.y * lobe.radii.z + lobe.radii.z * lobe.radii.x;
      cluster.weight += area;
      totalLobeArea += area;
      minY = Math.min(minY, lobe.center.y - lobe.radii.y);
      maxY = Math.max(maxY, lobe.center.y + lobe.radii.y);
      minX = Math.min(minX, lobe.center.x - lobe.radii.x);
      maxX = Math.max(maxX, lobe.center.x + lobe.radii.x);
      maxZ = Math.max(maxZ, Math.abs(lobe.center.z) + lobe.radii.z);
    }
  }

  return {
    center,
    clusters,
    totalLobeArea,
    halfW: Math.max(maxX - center.x, center.x - minX, maxZ),
    halfH: Math.max(maxY - center.y, center.y - minY),
    crownBottom: minY,
    crownTop: maxY,
    crownHeight: params.crownHeight,
    scallop: params.scallop,
    nominalBottom: crownBottom,
    nominalTop: crownBottom + height,
  };
}

function buildTrunk(params, rng, noise) {
  const height = params.trunkHeight;
  // Only a shallow plug sits under the contact plane; the trunk shape rounds
  // under there rather than showing a tall cylindrical skirt.
  const baseY = 0.0;
  const spiral = params.species === 'fantasy' ? params.spiral / 100 : 0;
  const count = spiral ? 25 : 10;
  const points = [];
  const radii = [];
  const leanX = params.lean * height * 0.34;
  const leanZ = rng.range(-0.06, 0.06);
  const wobbleSeed = rng.range(0, 100);

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = baseY + (height - baseY) * t;
    const bend = Math.pow(t, 1.45);
    const wobble = smoothstep(0, 0.22, t) * (1 - smoothstep(0.82, 1, t));
    const x =
      leanX * bend +
      (noise.fbm(wobbleSeed + t * 1.6, 0.5, 2.3, 2) * 0.075 + params.gnarl * 0.035 * Math.sin(t * 5.2)) * wobble;
    const z =
      leanZ * bend +
      (noise.fbm(1.7, wobbleSeed + t * 1.3, 8.4, 2) * 0.06 + params.gnarl * 0.025 * Math.cos(t * 4.4)) * wobble;
    // Fade the helix at both ends to keep the buttress and fork seated.
    const phase = t * TAU * 1.26 + wobbleSeed;
    const reach = height * 0.19 * spiral * Math.sin(t * Math.PI) ** 2;
    const twist = height * 0.066 * Math.sin(t * TAU) * Math.sin(t * Math.PI) * (params.trunkWave / 100);
    points.push(new THREE.Vector3(x + reach * Math.cos(phase) - twist, y, z + Math.abs(reach) * Math.sin(phase)));
    const taperT = Math.pow(t, 0.82);
    let radius = THREE.MathUtils.lerp(params.trunkRadius, params.trunkRadius * params.taper, taperT);
    // A slight upward swelling just below the fork reads as tension in the wood.
    radius *= 1 + 0.05 * Math.exp(-Math.pow((t - 0.86) / 0.12, 2));
    radii.push(radius);
  }

  const fork = points[points.length - 1].clone();
  const topRadius = radii[radii.length - 1];
  return { points, radii, fork, topRadius };
}

function clampToCrown(point, crown, marginX = 0.9, marginY = 0.92) {
  const dx = (point.x - crown.center.x) / (crown.halfW * marginX);
  const dy = (point.y - crown.center.y) / (crown.halfH * marginY);
  const dz = point.z / (crown.halfW * marginX);
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (length > 1) {
    const scale = 1 / length;
    point.x = crown.center.x + (point.x - crown.center.x) * scale;
    point.y = crown.center.y + (point.y - crown.center.y) * scale;
    point.z *= scale;
  }
  return point;
}

function sampleAlong(points, t) {
  if (points.length === 1) return points[0].clone();
  const scaled = t * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return points[index].clone().lerp(points[index + 1], local);
}

function directionAt(points, t) {
  const a = sampleAlong(points, Math.max(0, t - 0.02));
  const b = sampleAlong(points, Math.min(1, t + 0.02));
  return b.sub(a).normalize();
}

/**
 * Grow a recursive branch. The crown envelope gently folds wandering tips back inside
 * so the silhouette stays rounded instead of shooting off into space.
 */
function growBranch({
  start,
  direction,
  length,
  radius,
  depth,
  maxDepth,
  params,
  rng,
  noise,
  crown,
  branches,
  tips,
  seedOffset,
  outwardOrigin,
}) {
  const segmentCount = depth === 1 ? 6 : 4;
  const lifted = liftedCrown(params);
  const points = [start.clone()];
  const radii = [radius];
  let point = start.clone();
  let dir = direction.clone().normalize();

  for (let i = 1; i <= segmentCount; i++) {
    const t = i / segmentCount;
    const wander = new THREE.Vector3(
      noise.fbm(seedOffset + point.x * 0.7, point.y * 0.55, point.z * 0.7, 3),
      noise.fbm(point.x * 0.65, seedOffset + point.y * 0.5, point.z * 0.65, 3) * 0.55,
      noise.fbm(point.x * 0.7, point.y * 0.55, seedOffset + point.z * 0.7, 3),
    );
    dir.addScaledVector(wander, params.gnarl * 0.12);

    // Tropism: reach up, but let gravity take the tips.
    dir.y += params.upBias * 0.055;
    dir.y -= params.droop * 0.045 * t;

    // Gentle outward pressure keeps side branches spreading.
    if (depth > 1 || outwardOrigin) {
      const outward = new THREE.Vector3(point.x - crown.center.x, 0, point.z);
      if (outward.lengthSq() > 1e-6) {
        outward.normalize();
        dir.addScaledVector(outward, params.spread * 0.035);
      }
    }

    dir.normalize();
    point = point.clone().addScaledVector(dir, length / segmentCount);
    // A lifted crown needs room for its leaders to fork below the leaves.
    // Clamping the first segment to the ellipsoid pulls every limb upright.
    if (!lifted) {
      clampToCrown(point, crown, depth === 1 ? 0.88 : 0.96, depth === 1 ? 0.9 : 0.98);
    } else if (depth > 1) {
      // Ease secondary twigs into the nearest pad without pulling their
      // attachment off the parent spline or exposing tips through the leaves.
      const near = crown.clusters.reduce((a, b) =>
        a.center.distanceToSquared(point) < b.center.distanceToSquared(point) ? a : b);
      const delta = point.clone().sub(near.center).divide(near.radii);
      if (delta.lengthSq() > 0.64) {
        delta.setLength(0.8).multiply(near.radii).add(near.center);
        point.lerp(delta, t * t);
      }
    }
    points.push(point.clone());

    const taper = 1 - t * 0.42;
    radii.push(Math.max(0.012, radius * taper));
  }

  const branch = {
    points,
    radii,
    depth,
    seedOffset,
  };
  branches.push(branch);

  if (depth >= maxDepth) {
    tips.push({
      position: points[points.length - 1].clone(),
      direction: dir.clone(),
      radius: radii[radii.length - 1],
      depth,
      parent: branch,
    });
    return;
  }

  // Children grow from the outer half of the parent.
  const baseCount = depth === 1 ? 3 : 2;
  // Extra shoots are what make two trees of the same preset read as different
  // plants, so the count is drawn per parent rather than fixed by depth.
  const childCount = baseCount + (rng.chance(depth === 1 ? 0.3 : 0.22) ? 1 : 0);
  const fractions = [];
  for (let i = 0; i < childCount; i++) {
    fractions.push(0.42 + ((i + rng.range(0.1, 0.75)) / childCount) * 0.5);
  }
  fractions.sort((a, b) => a - b);

  for (let i = 0; i < childCount; i++) {
    const t = clamp(fractions[i], 0.38, 0.94);
    const childStart = sampleAlong(points, t);
    const parentDir = directionAt(points, t);
    const axis = new THREE.Vector3().crossVectors(parentDir, new THREE.Vector3(rng.range(-1, 1), rng.range(-0.4, 1), rng.range(-1, 1)));
    if (axis.lengthSq() < 1e-5) axis.set(rng.sign(), 0.2, rng.sign());
    axis.normalize();

    const angle = params.spread * rng.range(0.42, 0.85);
    const childDir = parentDir.clone().applyAxisAngle(axis, angle);
    childDir.applyAxisAngle(parentDir, rng.range(0, TAU));
    childDir.y += params.upBias * 0.2;
    childDir.normalize();

    const childLength = length * rng.range(0.56, 0.73) * (1 - (t - 0.4) * 0.25);
    const childRadius = Math.max(0.014, radii[Math.min(radii.length - 1, Math.round(t * (radii.length - 1)))] * rng.range(0.55, 0.7));

    growBranch({
      start: childStart,
      direction: childDir,
      length: childLength,
      radius: childRadius,
      depth: depth + 1,
      maxDepth,
      params,
      rng,
      noise,
      crown,
      branches,
      tips,
      seedOffset: seedOffset + rng.range(10, 80),
      outwardOrigin,
    });
  }
}

/**
 * Conifer branch radius is tied to the leader at the whorl height, not to the
 * trunk top, so every whorl meets the trunk with its own proportion.
 */
function radiusAt(radii, t) {
  const scaled = clamp(t, 0, 1) * (radii.length - 1);
  const index = Math.min(radii.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return THREE.MathUtils.lerp(radii[index], radii[index + 1], local);
}

function buildConiferTrunk(params, rng, noise, height) {
  const count = 12;
  const points = [];
  const radii = [];
  const leanX = params.lean * height * 0.1;
  const leanZ = rng.range(-0.04, 0.04);
  const wobbleSeed = rng.range(0, 100);
  const tipRadius = Math.max(0.014, params.trunkRadius * params.taper * 0.07);

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = height * t;
    const bend = Math.pow(t, 1.5);
    // The wobble fades out at the base so the root sleeve blends cleanly, and
    // stays tiny at the apex so the leader reads straight.
    const wobble = smoothstep(0.02, 0.28, t);
    const x =
      leanX * bend +
      (noise.fbm(wobbleSeed + t * 1.2, 0.4, 2.1, 2) * 0.05 + params.gnarl * 0.02 * Math.sin(t * 4.6)) * wobble;
    const z =
      leanZ * bend +
      (noise.fbm(1.3, wobbleSeed + t * 1.1, 7.2, 2) * 0.045 + params.gnarl * 0.016 * Math.cos(t * 3.9)) * wobble;
    points.push(new THREE.Vector3(x, y, z));
    const taperT = Math.pow(t, 0.9);
    radii.push(THREE.MathUtils.lerp(params.trunkRadius, tipRadius, taperT));
  }

  const fork = points[points.length - 1].clone();
  return { points, radii, fork, topRadius: radii[radii.length - 1] };
}

function buildConiferSkeleton(params, rng, noise) {
  // The broadleaf sliders are tuned for a 3-4 m tree. A spruce needs a taller
  // leader, so height and cone radius scale off the same controls.
  const height = Math.max(2.2, params.trunkHeight * 1.55);
  // Trim the wooden leader slightly so its tip hides inside the top blades.
  const trunk = buildConiferTrunk(params, rng.fork('trunk'), noise, height * 0.98);
  const baseRadius = Math.max(0.55, params.crownWidth * 0.34);
  const mid = sampleAlong(trunk.points, 0.55);
  const crown = {
    center: new THREE.Vector3(mid.x, height * 0.55, mid.z),
    clusters: [],
    totalLobeArea: 0,
    halfW: baseRadius,
    halfH: height * 0.48,
    crownBottom: height * 0.12,
    crownTop: height,
    crownHeight: height * 0.9,
    scallop: params.scallop,
    nominalBottom: height * 0.12,
    nominalTop: height,
    cone: { baseRadius, height, baseY: 0 },
  };

  const branches = [];
  const tips = [];
  const tiers = [];
  const whorlRng = rng.fork('whorls');
  const levels = clamp(Math.round(params.branchLevels), 2, 5);
  // Branch depth doubles as whorl density here: 8 whorls at depth 2, 18 at 5.
  const whorls = clamp(Math.round(THREE.MathUtils.lerp(8, 18, (levels - 2) / 3)), 8, 18);
  const perWhorl = clamp(Math.round(params.limbs), 2, 5);
  const even = params.tierSpacing === 'even';
  const startT = even ? 0.37 : 0.34;
  const endT = 0.97;
  const phase = whorlRng.range(0, TAU);
  // `gnarl` doubles as the irregularity dial for conifers: it nudges whorl
  // spacing, tier reach, branch length, and the occasional missing bough, so
  // the tree stops reading as a perfect stacked cone.
  const irregularity = clamp(params.gnarl ?? 0.4, 0, 1);

  for (let w = 0; w < whorls; w++) {
    const evenT = startT + (endT - startT) * (w / Math.max(1, whorls - 1));
    const t = clamp(
      evenT + whorlRng.range(-0.022, 0.022) * (0.6 + irregularity * 1.4) * (even ? 0.35 : 1),
      startT,
      endT,
    );
    const radialScale = 1 + whorlRng.range(-0.14, 0.14) * (0.5 + irregularity);
    const coneRadius = baseRadius * Math.pow(1 - t, 1.02) * radialScale;
    // A fixed cutoff leaves a bare section below a sapling's apex.
    if (coneRadius < 0.12 * Math.min(1, (params.age ?? 50) / 100 + 0.5)) continue;
    // The foliage builder wraps leaf rings around these tiers, so record the
    // axis and radius for each whorl instead of making it re-derive them.
    tiers.push({ t, radius: coneRadius, center: sampleAlong(trunk.points, t) });
    const count = perWhorl + (whorlRng.chance(0.3) ? 1 : 0);

    for (let i = 0; i < count; i++) {
      // A few boughs per tree never grow, leaving the silhouette uneven.
      if (i > 0 && whorlRng.chance(0.03 + irregularity * 0.07)) continue;
      // Golden-angle offset between whorls keeps successive rings from lining
      // up, which is what makes a procedural conifer look machine-made.
      const azimuth = phase + w * 2.399963 + (i / count) * TAU + whorlRng.range(-0.14, 0.14);
      const length = coneRadius * (0.58 + params.spread * 0.1) * whorlRng.range(0.86, 1.12);
      const start = sampleAlong(trunk.points, t);
      const outward = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
      start.x += outward.x * 0.02;
      start.z += outward.z * 0.02;

      const drop =
        0.08 +
        params.droop * 0.4 -
        params.upBias * 0.22 +
        whorlRng.range(-0.16, 0.16) * (0.4 + irregularity);
      let heading = new THREE.Vector3(outward.x, -drop, outward.z).normalize();
      const startRadius = Math.max(
        0.025,
        radiusAt(trunk.radii, t) * (0.2 + 0.12 * (1 - t)) * whorlRng.range(0.9, 1.12),
      );
      const points = [start.clone()];
      const radii = [startRadius];
      const segments = 3;
      let point = start.clone();

      for (let s = 1; s <= segments; s++) {
        const local = s / segments;
        heading.y -= params.droop * 0.05 * local;
        heading.x += noise.fbm(point.x * 0.8 + w * 0.7, point.y * 0.6, point.z * 0.8, 2) * params.gnarl * 0.05;
        heading.z += noise.fbm(point.x * 0.7, point.y * 0.6 + 4.2, point.z * 0.7, 2) * params.gnarl * 0.05;
        heading.normalize();
        point = point.clone().addScaledVector(heading, length / segments);
        points.push(point.clone());
        radii.push(Math.max(0.012, startRadius * (1 - local * 0.55)));
      }

      branches.push({ points, radii, depth: 1 });
      tips.push({ position: points[points.length - 1].clone(), direction: heading.clone() });
    }
  }

  return {
    trunk,
    branches,
    tips,
    tiers,
    crown,
    species: 'conifer',
    forkSleeve: false,
    needles: true,
    height,
  };
}

/**
 * Willow domes are shallow umbrellas, not round masses: one high central crown
 * plus a ring of side umbrellas that sit progressively lower and wider. Each
 * dome carries its own curtain length, so the outer skirts can hang almost to
 * the ground while the centre keeps the fork readable.
 */
function buildWillowCrown(params, rng) {
  const halfW = params.crownWidth * 0.5;
  const height = params.crownHeight;
  const count = clamp(Math.round(params.puffs), 5, 9);
  const center = new THREE.Vector3(
    params.lean * height * 0.08 + params.crownSkew * halfW * 0.3,
    params.trunkHeight + height * 0.6,
    0,
  );
  // Stagger the height around a full ring. Even azimuth spacing leaves room
  // for the lower umbrellas to read as separate masses from the sides too.
  const yaw = rng.range(0, TAU);
  const clusters = [];

  for (let i = 0; i < count; i++) {
    let x;
    let z;
    let y;
    let rx;
    let ry;
    let drop;

    if (i === 0) {
      x = rng.range(0.015, 0.10);
      z = rng.range(-0.04, 0.04);
      y = 0.93 + rng.range(-0.02, 0.02);
      rx = rng.range(0.36, 0.39);
      ry = rng.range(0.24, 0.27);
      drop = 1.97;
    } else {
      const k = i - 1;
      const high = k % 2 !== 0;
      const spacing = TAU / (count - 1);
      const azimuth = params.domeLayout === 'open'
        ? (count === 5 ? [0.12, -0.94, 3.06, -2.25][k] : Math.PI / 2 + (k + 0.5) * spacing) + yaw * 0.03
        : yaw + (k - (high ? 0.2 : 0)) * spacing + rng.range(-0.16, 0.16);
      const radial = (high ? 0.55 : 0.7) * rng.range(0.94, 1.06);
      x = Math.cos(azimuth) * radial;
      z = Math.sin(azimuth) * radial;
      y = (high ? 0.74 : 0.46) + rng.range(-0.025, 0.025);
      rx = (high ? 0.3 : 0.31) * rng.range(0.95, 1.05);
      ry = 0.23 * rng.range(0.95, 1.05);
      drop = high ? 1.8 : 2.25;
    }

    const cx = center.x + x * halfW;
    const cz = z * halfW;
    const cy = params.trunkHeight + height * y;
    rx *= halfW;
    ry *= height;
    const strandDrop = drop * (0.7 + params.droop * 1.1);

    const rz = rx * rng.range(0.94, 1.06);
    const clusterCenter = new THREE.Vector3(cx, cy, cz);
    const radii = new THREE.Vector3(rx, ry, rz);
    clusters.push({
      center: clusterCenter,
      radii,
      lobes: [{ center: clusterCenter.clone(), radii: radii.clone() }],
      phase: rng.range(0, 100),
      weight: rx * ry + ry * rz + rz * rx,
      strandDrop,
    });
  }

  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  let maxZ = 0;
  let totalLobeArea = 0;
  for (const cluster of clusters) {
    cluster.weight = 0;
    for (const lobe of cluster.lobes) {
      const area =
        lobe.radii.x * lobe.radii.y + lobe.radii.y * lobe.radii.z + lobe.radii.z * lobe.radii.x;
      cluster.weight += area;
      totalLobeArea += area;
      minY = Math.min(minY, lobe.center.y - lobe.radii.y - cluster.strandDrop);
      maxY = Math.max(maxY, lobe.center.y + lobe.radii.y);
      minX = Math.min(minX, lobe.center.x - lobe.radii.x);
      maxX = Math.max(maxX, lobe.center.x + lobe.radii.x);
      maxZ = Math.max(maxZ, Math.abs(lobe.center.z) + lobe.radii.z);
    }
  }

  return {
    center,
    clusters,
    totalLobeArea,
    halfW: Math.max(maxX - center.x, center.x - minX, maxZ),
    halfH: Math.max(maxY - center.y, center.y - minY),
    crownBottom: minY,
    crownTop: maxY,
    crownHeight: height,
    scallop: params.scallop,
    nominalBottom: center.y - height * 0.5,
    nominalTop: center.y + height * 0.5,
    weeping: true,
  };
}

/** Sweep out of the parent before turning upward into the crown. */
function growWillowLimb(start, target, radius, depth, heading, params, noise, seedOffset) {
  const segments = 8;
  const points = [start.clone()];
  const radii = [radius];
  const span = target.clone().sub(start);
  const across = new THREE.Vector3(-span.z, 0, span.x).normalize();
  const length = span.length();
  const reach = Math.hypot(span.x, span.z);
  const elbow = start.clone().addScaledVector(heading, length * 0.36);
  const shoulder = target.clone().lerp(start, 0.1);
  shoulder.y = Math.max(start.y, shoulder.y - reach * (0.31 + (1 - params.upBias) * 0.14));
  const curve = new THREE.CubicBezierCurve3(start, elbow, shoulder, target);
  const turn = reach * params.gnarl * 0.13;

  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const next = curve.getPoint(t);
    const wobble = Math.sin(t * Math.PI) * noise.fbm(seedOffset + t * 3.5, 0.5, 2.3, 2);
    next.addScaledVector(across, wobble * turn);
    points.push(next);
    radii.push(Math.max(0.012, radius * (1 - 0.85 * t ** 1.38)));
  }

  return { points, radii, depth, seedOffset };
}

function buildWillowSkeleton(params, rng, noise) {
  const crown = buildWillowCrown(params, rng.fork('crown'));
  const trunk = buildTrunk(params, rng.fork('trunk'), noise);
  // The lower trunk stays planted while the waist bends one way and the
  // shoulders swing back. Apply the bend before sampling limb attachments.
  const bowRng = rng.fork('trunk-bow');
  const bowAngle = bowRng.range(-0.5, 0.5);
  const bow = params.trunkHeight * (0.075 + params.gnarl * 0.07);
  for (let i = 0; i < trunk.points.length; i++) {
    const t = i / (trunk.points.length - 1);
    const waist = -0.76 * smoothstep(0.08, 0.3, t);
    const shoulderSwing = 1.6 * smoothstep(0.27, 0.72, t) - 0.16 * smoothstep(0.78, 1, t);
    const offset = (waist + shoulderSwing) * bow;
    trunk.points[i].x += Math.cos(bowAngle) * offset;
    trunk.points[i].z += Math.sin(bowAngle) * offset;
    const shoulder = Math.exp(-((t - 0.7) ** 2) / 0.035);
    trunk.radii[i] *= 1 + 0.19 * shoulder * Math.sin(Math.PI * t);
  }
  trunk.fork.copy(trunk.points[trunk.points.length - 1]);
  const branches = [];
  const tips = [];
  const willowRng = rng.fork('willow');

  const addLimb = (start, target, radius, depth, heading) => {
    const limb = growWillowLimb(start, target, radius, depth, heading, params, noise, willowRng.range(0, 100));
    branches.push(limb);
    tips.push({
      position: limb.points.at(-1).clone(),
      direction: directionAt(limb.points, 1),
      radius: limb.radii.at(-1),
      depth,
    });
    return limb;
  };
  addLimb(
    sampleAlong(trunk.points, 0.88), crown.clusters[0].center,
    trunk.topRadius * 0.97, 1, directionAt(trunk.points, 0.88),
  );

  // The lowest domes sit on the main sweeping boughs. Other domes are fed
  // by forks off the nearest bough, instead of separate spokes from the trunk.
  const sideDomes = crown.clusters.slice(1).sort((a, b) => a.center.y - b.center.y);
  const boughCount = Math.min(sideDomes.length, Math.round(params.limbs));
  const boughs = sideDomes.slice(0, boughCount).map((cluster, index) => {
    const at = 0.79 + index / Math.max(1, boughCount - 1) * 0.14;
    const start = sampleAlong(trunk.points, at);
    const outward = cluster.center.clone().sub(start).setY(0).normalize();
    const heading = outward.clone().setY(0.78 + params.upBias * 0.66).normalize();
    const radius = radiusAt(trunk.radii, at) * willowRng.range(0.85, 0.98);
    const limb = addLimb(start, cluster.center, radius, 1, heading);
    return { limb, outward };
  });

  for (const cluster of sideDomes.slice(boughCount)) {
    const outward = cluster.center.clone().sub(trunk.fork).setY(0).normalize();
    const closest = boughs.reduce((best, next) =>
      next.outward.dot(outward) > best.outward.dot(outward) ? next : best);
    const parent = closest.limb;
    // Sample the same spline and parameterization used by the bark sweep to
    // bury the base inside the parent tube, even at the sharpest bend.
    const curve = new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', 0.4);
    const at = willowRng.range(0.38, 0.51);
    const start = curve.getPoint(at);
    const heading = curve.getTangent(at).lerp(cluster.center.clone().sub(start).normalize(), 0.65).normalize();
    addLimb(start, cluster.center, radiusAt(parent.radii, at) * 0.65, 2, heading);
  }

  for (const parent of branches.slice()) {
    if (parent.depth < params.branchLevels) {
      const curve = new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', 0.4);
      const at = willowRng.range(0.61, 0.76);
      const start = curve.getPoint(at);
      const heading = curve.getTangent(at);
      const tip = start.clone().addScaledVector(
        heading.clone().applyAxisAngle(_up, willowRng.sign() * 0.58).addScaledVector(_up, 0.6),
        curve.getLength() * 0.2,
      );
      addLimb(start, tip, radiusAt(parent.radii, at) * 0.51, parent.depth + 1, heading);
    }
  }

  return {
    trunk,
    branches,
    tips,
    tiers: [],
    crown,
    species: 'willow',
    forkSleeve: true,
    needles: false,
    weeping: true,
  };
}

function buildPalmSkeleton(params, rng, noise) {
  const height = params.trunkHeight * 1.48;
  const points = [];
  const radii = [];
  const segments = 14;
  const depthLean = rng.range(-0.045, 0.045);
  const phase = rng.range(0, 80);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const sway = Math.pow(t, 1.85);
    const wobble = Math.sin(t * Math.PI) * params.gnarl;
    points.push(new THREE.Vector3(
      height * params.lean * 0.16 * sway + wobble * 0.15 * noise.fbm(phase, t * 2, 0, 2),
      t * height,
      height * depthLean * sway + wobble * 0.15 * noise.fbm(phase, t * 2, 5, 2),
    ));
    const taper = THREE.MathUtils.lerp(1, params.taper, Math.pow(t, 0.8));
    const foot = 1 + 0.16 * (1 - smoothstep(0, 0.16, t));
    radii.push(params.trunkRadius * taper * foot);
  }
  const fork = points[segments].clone();
  return {
    trunk: { points, radii, fork, topRadius: radii[segments] },
    branches: [],
    tips: [],
    tiers: [],
    crown: {
      center: fork.clone(),
      clusters: [],
      halfW: params.crownWidth / 2,
      halfH: params.crownHeight / 2,
      crownBottom: Math.max(0, height - params.crownHeight / 2),
      crownTop: height + params.crownHeight / 2,
    },
    species: 'palm',
    forkSleeve: false,
    needles: false,
  };
}

export function buildSkeleton(params, rng, noise) {
  if (params.species === 'cactus') return growCactus(params, rng.fork('cactus'));
  if (params.species === 'bamboo') return growBamboo(params, rng.fork('bamboo'));
  const skeleton = buildSpecies(params, rng, noise);
  skeleton.roots ??= buildRoots(params, skeleton.trunk);
  if (!skeleton.cap) addSnags(skeleton, params, rng.fork('age-snags'));
  return skeleton;
}

function buildSpecies(params, rng, noise) {
  if (params.species === 'fantasy') {
    const stream = rng.fork('fantasy');
    if (params.fantasyForm === 'cap') {
      const trunk = buildTrunk(params, stream.fork('trunk'), noise);
      const halfH = params.crownHeight * 0.22;
      return {
        species: 'fantasy', cap: true, trunk, branches: [], tips: [], tiers: [], needles: false, forkSleeve: false,
        crown: {
          center: trunk.fork.clone().addScaledVector(_up, halfH), clusters: [], halfW: params.crownWidth / 2,
          halfH, crownBottom: trunk.fork.y, crownTop: trunk.fork.y + 2 * halfH,
        },
      };
    }
    const grow = params.fantasyForm === 'veil' ? buildWillowSkeleton : buildBroadleafSkeleton;
    return { ...grow(params, stream, noise), species: 'fantasy', tiers: [] };
  }
  if (params.species === 'mangrove') {
    const stream = rng.fork('mangrove');
    const trunk = buildTrunk(params, stream.fork('trunk'), noise);
    const roots = growStilts(params, trunk, stream.fork('stilts'));
    const { center, clusters, branches, tips } = growTropical(
      { ...params, propRoots: 0 }, trunk, stream.fork('crown'),
    );
    return {
      species: params.species, trunk, roots, branches, tips, tiers: [], needles: false, forkSleeve: true,
      crown: measureCrown(params, center, clusters, trunk.fork.y),
    };
  }
  if (params.species === 'baobab') {
    const stream = rng.fork('baobab');
    return growBaobab(params, buildTrunk(params, stream.fork('trunk'), noise), stream);
  }
  if (params.species === 'flowering' || params.species === 'fruit') {
    return { ...buildBroadleafSkeleton(params, rng.fork(params.species), noise), species: params.species, tiers: [] };
  }
  if (params.species === 'deadwood') {
    const stream = rng.fork('deadwood');
    return growDeadwood(params, buildTrunk(params, stream.fork('trunk'), noise), stream);
  }
  if (params.species === 'savanna' || params.species === 'tropical' || params.species === 'bonsai') {
    const stream = rng.fork(params.species);
    const trunk = buildTrunk(params, stream.fork('trunk'), noise);
    const grow = { tropical: growTropical, savanna: growSavanna, bonsai: growBonsai }[params.species];
    const { center, clusters, branches, tips } = grow(params, trunk, stream);
    return {
      species: params.species, trunk, branches, tips, tiers: [], needles: false, forkSleeve: params.species !== 'bonsai',
      crown: measureCrown(params, center, clusters, trunk.fork.y),
    };
  }
  if (params.species === 'conifer') return buildConiferSkeleton(params, rng, noise);
  if (params.species === 'willow') return buildWillowSkeleton(params, rng, noise);
  if (params.species === 'palm') return buildPalmSkeleton(params, rng.fork('palm'), noise);
  return buildBroadleafSkeleton(params, rng, noise);
}

function buildBroadleafSkeleton(params, rng, noise) {
  const crown = buildCrown(params, rng.fork('crown'), noise);
  const trunk = buildTrunk(params, rng.fork('trunk'), noise);

  const branches = [];
  const tips = [];
  const count = clamp(Math.round(params.limbs), 2, 5);
  // Fully random fork orientation per seed. The limbs then fan out over 360°,
  // so the tree has structure on every side instead of a staged front.
  const azimuthOffset = rng.range(0, TAU);
  // One limb is allowed to be the leader; the others stay shorter. This breaks
  // the symmetry that makes procedural trees look manufactured.
  const leader = rng.int(0, count - 1);
  const limbSpread = params.crownWidth * 0.5;

  for (let i = 0; i < count; i++) {
    const spacing = TAU / count;
    const azimuth = azimuthOffset + i * spacing + rng.range(-0.36, 0.36);
    // A little more upright for the first limb; side limbs fan wider.
    const polar = clamp(rng.range(0.42, 0.95) + (i === 0 ? -0.12 : 0), 0.32, 1.2);
    const direction = new THREE.Vector3(
      Math.sin(polar) * Math.cos(azimuth),
      Math.cos(polar),
      Math.sin(polar) * Math.sin(azimuth),
    ).normalize();

    const dominance = i === leader ? rng.range(1.12, 1.24) : rng.range(0.88, 1.04);
    let length = limbSpread * rng.range(0.6, 0.78) * dominance;
    if (liftedCrown(params)) {
      const lower = Math.ceil((crown.clusters.length - 1) * 0.57);
      const target = crown.clusters[1 + Math.floor(i * lower / count)].center;
      direction.subVectors(target, trunk.fork);
      length = direction.length() * (i === leader ? 1.1 : 0.93);
      direction.normalize();
    }
    const radius = Math.max(
      0.09,
      trunk.topRadius * (count <= 3 ? 0.78 : 0.66) * rng.range(0.94, 1.05),
    );
    // Start each limb deep inside the top of the trunk so its first ring is
    // fully buried. The visible union is then formed where the limb swells out
    // through the trunk wall (see the base flare in bark.js), which reads as
    // one continuous piece of wood.
    const outward = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    const start = trunk.fork
      .clone()
      .addScaledVector(outward, trunk.topRadius * 0.1)
      .addScaledVector(_up, -trunk.topRadius * 1.0);
    growBranch({
      start,
      direction,
      length,
      radius,
      depth: 1,
      maxDepth: clamp(Math.round(params.branchLevels), 2, 5),
      params,
      rng: rng.fork(`limb-${i}`),
      noise,
      crown,
      branches,
      tips,
      seedOffset: rng.range(0, 100),
      outwardOrigin: true,
    });
  }

  return { trunk, branches, tips, crown, species: 'broadleaf', forkSleeve: true, needles: false };
}
