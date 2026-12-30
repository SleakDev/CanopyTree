import * as THREE from 'three';

const TAU = 2 * Math.PI;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

// A tall central leader carries the emergent crown. The lower limbs spread
// into gaps between the upper fans, letting light through to the fork.
export function growTropical(p, trunk, rng) {
  const width = p.crownWidth / 2;
  const height = p.crownHeight;
  const center = trunk.fork.clone();
  center.x += width * p.crownSkew * 0.46;
  center.y += height * 0.55;
  center.y += height * (p.crownLift / 100);
  const clusters = [];
  const branches = [];
  const tips = [];
  const count = Math.round(p.puffs);
  const lower = Math.ceil((count - 1) * 0.58);
  const upper = count - lower - 1;
  const phase = rng.range(0, TAU);
  const layers = p.layerSpread / 100;
  for (let i = 0; i < count; i++) {
    const stream = rng.fork(`fan-${i}`);
    const low = i > 0 && i <= lower;
    const angle = phase + (low ? (i - 1) / lower : (i - lower - 0.5) / upper) * TAU
      + stream.range(-0.21, 0.21);
    const reach = width * (i === 0 ? 0.08 : low ? 0.68 : 0.48) * stream.range(0.86, 1.09);
    const tier = i === 0 ? 0.46 : low ? -0.38 : 0.1;
    const pos = center.clone();
    pos.x += Math.cos(angle) * reach;
    pos.z += Math.sin(angle) * reach * 0.87;
    pos.y += height * (tier * layers + stream.range(-0.18, 0.18) * p.scallop - (low ? p.droop * 0.14 : 0));
    pos.y = Math.max(pos.y, trunk.fork.y + 0.05 * height);
    const size = width * (i === 0 ? 0.45 : 0.33) * Math.sqrt(9 / count) * stream.range(0.87, 1.1);
    const radii = new THREE.Vector3(size, Math.min(size * 0.84, height * 0.2), size * 0.86);
    const lobes = [{ center: pos, radii }];
    for (const side of [-1, 1]) {
      const a = angle + side * stream.range(0.8, 1.7);
      const offset = new THREE.Vector3(Math.cos(a), stream.range(-0.6, 0.18), Math.sin(a));
      lobes.push({
        center: pos.clone().addScaledVector(offset.multiply(radii), 0.53 + p.scallop * 0.36),
        radii: radii.clone().multiplyScalar(stream.range(0.53, 0.78)),
      });
    }
    clusters.push({ center: pos, radii, lobes, phase: stream.range(0, TAU) });
  }

  function attach(parent, t) {
    return new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', 0.4).getPoint(t);
  }

  function grow(parent, at, target, depth, stream) {
    const start = attach(parent, at);
    const delta = target.clone().sub(start);
    const side = new THREE.Vector3(-delta.z, 0, delta.x).normalize();
    const index = at * (parent.radii.length - 1);
    const radius = THREE.MathUtils.lerp(parent.radii[Math.floor(index)], parent.radii[Math.ceil(index)], index % 1)
      * (depth === 1 ? 0.83 : 0.66);
    const points = [start];
    const radii = [radius];
    const bend = stream.range(-0.25, 0.25) * p.gnarl * delta.length();
    for (const t of [0.22, 0.5, 0.78, 1]) {
      const arc = Math.sin(Math.PI * t);
      const point = start.clone().addScaledVector(delta, t + arc * (p.spread - 1) * 0.39);
      point.y = start.y + delta.y * t + arc * (p.upBias - 0.42) * delta.length() * 0.38;
      point.addScaledVector(side, bend * Math.sin(TAU * t));
      points.push(point);
      radii.push(Math.max(0.009, radius * (1 - 0.84 * t ** 1.45)));
    }
    const limb = { points, radii, depth };
    branches.push(limb);
    tips.push({ position: target.clone(), direction: target.clone().sub(points.at(-2)).normalize(), depth, radius: radii.at(-1) });
    return limb;
  }

  const leaders = new Map();
  const limbs = Math.round(p.limbs);
  for (let i = 0; i < limbs; i++) {
    const index = i === 0 ? 0 : 1 + Math.floor((i - 1) * Math.max(lower, limbs - 1) / (limbs - 1));
    const fan = clusters[index];
    leaders.set(fan, grow(trunk, 1 - i * 0.025, fan.center, 1, rng.fork(`limb-${i}`)));
  }
  const boughs = [];
  for (const [i, fan] of clusters.entries()) {
    const stream = rng.fork(`fork-${i}`);
    let parent = leaders.get(fan);
    if (!parent) {
      const distance = other => other.center.distanceToSquared(fan.center);
      const nearest = [...leaders.keys()].reduce((a, b) => distance(a) < distance(b) ? a : b);
      parent = grow(leaders.get(nearest), stream.range(0.28, 0.57), fan.center, 2, stream);
    }
    if (i > 0 && i <= lower) boughs.push(parent);
    for (let depth = parent.depth + 1; depth <= Math.round(p.branchLevels); depth++) {
      parent = grow(parent, stream.range(0.53, 0.74), fan.lobes[1 + depth % 2].center, depth, stream);
    }
  }

  // Banyan pillars descend from live boughs. Extend the foot through the
  // clipping plane so the bark and voxel passes both produce planted toes.
  for (let i = 0; i < Math.round(p.propRoots); i++) {
    const stream = rng.fork(`pillar-${i}`);
    const row = Math.floor(i / boughs.length);
    const top = attach(boughs[i % boughs.length], 0.9 - (row * 0.19) % 0.53 + stream.range(-0.036, 0.036));
    const radius = p.trunkRadius * stream.range(0.13, 0.29);
    const angle = phase + i * goldenAngle;
    const side = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const points = [0, 0.23, 0.56, 0.89, 1].map(t => {
      const point = top.clone().addScaledVector(side, radius * (t * 2 + Math.sin(t * TAU) * p.gnarl));
      point.y = THREE.MathUtils.lerp(top.y, -radius * 0.3, t);
      return point;
    });
    branches.push({ points, radii: [1, 0.75, 0.65, 0.9, 1.85].map(f => f * radius), depth: 2, pillar: true });
  }
  return { center, clusters, branches, tips };
}
