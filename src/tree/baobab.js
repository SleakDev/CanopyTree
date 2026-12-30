import * as THREE from 'three';

const TAU = 2 * Math.PI;
const { lerp, smoothstep } = THREE.MathUtils;

// Keep the shared trunk spline so roots, vines and the fork all follow the
// bottle profile. Most of the swelling sits below the high, narrow shoulders.
export function growBaobab(p, trunk, rng) {
  const swelling = p.trunkSwell / 100;
  const shoulder = p.shoulderHeight / 100;
  const original = trunk.radii;
  trunk.radii = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    const u = t * (original.length - 1);
    const belly = (0.68 + 0.32 * smoothstep(t, 0, shoulder * 0.63))
      * (1 - smoothstep(t, shoulder * 0.76, 1));
    return lerp(original[Math.floor(u)], original[Math.ceil(u)], u % 1) + p.trunkRadius * swelling * 1.42 * belly;
  });
  const line = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  trunk.points = line.getPoints(40);
  const branches = [];
  const tips = [];
  const bounds = new THREE.Box3();
  const levels = Math.round(p.branchLevels);
  const limbs = Math.round(p.limbs);
  const phase = rng.range(0, TAU);
  const width = p.crownWidth * 0.5;
  const height = p.crownHeight;

  // Each stout arm divides into two rising forks, with a smaller spur
  // on some elbows. Use the actual sweep spline for buried attachments.
  function grow(start, angle, depth, radius, stream) {
    const main = depth === 1;
    const reach = width * (main ? 0.49 : 0.32 * 0.68 ** (depth - 2))
      * stream.range(0.71, 1.23) * p.spread;
    const rise = height * (main ? 0.4 : 0.27 * 0.71 ** (depth - 2))
      * stream.range(0.55, 1.36) * (0.55 + p.upBias * 0.78);
    const forward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const across = new THREE.Vector3(-forward.z, 0, forward.x);
    const points = [start];
    const radii = [radius];
    const kink = stream.sign() * p.gnarl * reach * stream.range(0.06, 0.21);
    const elbow = stream.range(0.29, 0.65);
    for (const t of [0.2, 0.46, 0.72, 1]) {
      const sideways = t < 0.46 ? elbow * t / 0.46 : lerp(elbow, 1, (t - 0.46) / 0.54);
      const point = start.clone().addScaledVector(forward, reach * sideways);
      point.addScaledVector(across, kink * Math.sin(t * TAU));
      point.x += p.crownSkew * width * t * 0.24 / depth;
      point.y += rise * (t - Math.sin(t * Math.PI) * (0.04 + p.droop * 0.33));
      points.push(point);
      radii.push(radius * (1 - t * (depth === levels ? 0.84 : 0.44)));
    }
    const branch = { points, radii, depth };
    branches.push(branch);
    if (depth === levels) {
      bounds.expandByPoint(points[4]);
      tips.push({
        position: points[4], direction: points[4].clone().sub(points[3]).normalize(),
        depth, radius: radii[4], branch,
      });
      return;
    }
    const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.4);
    const sign = stream.sign();
    const children = depth === 2 && stream.chance(0.64) ? 3 : 2;
    for (let i = 0; i < children; i++) {
      const child = stream.fork(i);
      const at = i === 0 ? 1 : i === 1 ? child.range(0.53, 0.84) : 0.39;
      const turn = [0.48, -0.92, 1.7][i] * sign * child.range(0.64, 1.38);
      grow(curve.getPoint(at), angle + turn, depth + 1, radius * [0.54, 0.46, 0.34][i], child);
    }
  }

  for (let i = 0; i < limbs; i++) {
    const stream = rng.fork(`arm-${i}`);
    const angle = phase + (i + stream.range(-0.19, 0.19)) * TAU / limbs;
    const start = trunk.fork.clone();
    start.y -= trunk.topRadius * stream.range(0.48, 0.88);
    const radius = trunk.topRadius * stream.range(0.56, 0.75) * (p.branchGirth / 100);
    grow(start, angle, 1, radius, stream);
  }
  const size = bounds.getSize(new THREE.Vector3());
  return {
    species: 'baobab', trunk, branches, tips, tiers: [], forkSleeve: true, needles: false,
    crown: {
      clusters: [], center: bounds.getCenter(new THREE.Vector3()),
      halfW: Math.max(size.x, size.z) / 2, halfH: size.y / 2,
      crownBottom: bounds.min.y, crownTop: bounds.max.y,
    },
  };
}

export function baobabAnchors(anchors, skeleton, p, rng) {
  // Rank the tips once. Increasing cover reveals more tufts while retaining
  // all previously selected sites and the same order of blade placement.
  const ranked = skeleton.tips.map(tip => ({ tip, rank: rng.float() })).sort((a, b) => a.rank - b.rank);
  const count = Math.ceil(ranked.length * p.leafCover / 100);
  for (let i = 0; i < count; i++) {
    const { tip } = ranked[i];
    const curve = new THREE.CatmullRomCurve3(tip.branch.points, false, 'catmullrom', 0.4);
    const sprays = Math.max(1, Math.round(p.leafDensity * 4));
    for (let j = 0; j < sprays; j++) {
      const angle = j * 2.4 + i;
      const normal = new THREE.Vector3(Math.cos(angle), rng.range(0.14, 0.93), Math.sin(angle)).normalize();
      anchors.push({
        position: curve.getPoint(1 - j * 0.57 / sprays), normal, kind: 'baobab', cluster: i,
        leafCount: Math.round(p.rosetteLeaves), size: rng.range(0.73, 1.17),
        exposureOffset: 0.08, hueShift: rng.range(-6, 6),
      });
    }
  }
}
