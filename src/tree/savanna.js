import * as THREE from 'three';

const TAU = 2 * Math.PI;

// The outer pads share a skyline. Scallop separates them vertically, while
// one or more smaller inner pads close the opening above the fork.
function umbrella(params, fork, rng) {
  const { crownHeight: height, crownSkew, scallop } = params;
  const puffs = Math.round(params.puffs);
  const width = params.crownWidth / 2;
  const center = fork.clone();
  center.x += crownSkew * width * 0.52;
  center.y += height * 0.82;
  const outer = Math.max(Math.round(params.limbs), Math.round(puffs * 0.76));
  const yaw = rng.range(0, TAU);
  const clusters = [];
  for (let i = 0; i < puffs; i++) {
    const rim = i < outer;
    const angle = yaw + TAU * (rim ? i / outer : (i - outer + 0.5) / (puffs - outer)) + rng.range(-0.13, 0.13);
    const reach = width * (rim ? rng.range(0.57, 0.73) : puffs - outer === 1 ? 0 : 0.22);
    const radius = width * (rim ? 0.35 : 0.4) * Math.sqrt(8 / puffs) * rng.range(0.91, 1.12);
    const thickness = Math.min(radius * 0.53, height * 0.14) * rng.range(0.78, 1.06);
    const radii = new THREE.Vector3(radius, thickness, radius * rng.range(0.75, 1));
    const pad = center.clone();
    pad.x += Math.cos(angle) * reach;
    pad.z += Math.sin(angle) * reach * 0.82;
    pad.y += height * ((rim ? -params.droop * 0.24 : 0.1) + scallop * rng.range(-0.38, 0.09));
    // A strong prevailing wind lifts the windward edge of the umbrella.
    pad.y -= crownSkew * Math.abs(crownSkew) * (pad.x - center.x) * 0.16;
    const lobes = [{ center: pad, radii }];
    for (const side of [-1, 1]) {
      const a = angle + side * rng.range(0.65, 1.6);
      const offset = new THREE.Vector3(Math.cos(a), -0.15, Math.sin(a)).multiply(radii);
      lobes.push({
        center: pad.clone().addScaledVector(offset, 0.58 + scallop * 0.27),
        radii: radii.clone().multiplyScalar(rng.range(0.5, 0.7)),
      });
    }
    clusters.push({ center: pad, radii, lobes, phase: rng.range(0, TAU) });
  }
  return { center, clusters, outer };
}

export function growSavanna(params, trunk, rng) {
  // Two opposing bends leave the roots and the fork at their authored positions.
  const bend = rng.fork('bend').sign() * params.trunkHeight * params.gnarl * 0.12;
  trunk.points.forEach((point, i) => {
    const t = i / (trunk.points.length - 1);
    if (t > 0.2 && t < 1) point.x += bend * Math.sin((t - 0.2) * TAU / 0.8);
  });
  const { center, clusters, outer } = umbrella(params, trunk.fork, rng.fork('pads'));
  const branches = [];
  const tips = [];

  function grow(parent, at, target, depth, stream) {
    // Match the bark sweep so even a sharply bent parent encloses the joint.
    const curve = new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', 0.4);
    const start = curve.getPoint(at);
    const span = target.clone().sub(start);
    const across = new THREE.Vector3(-span.z, 0, span.x).normalize();
    const index = at * (parent.radii.length - 1);
    const base = THREE.MathUtils.lerp(parent.radii[Math.floor(index)], parent.radii[Math.ceil(index)], index % 1);
    const radius = base * (depth === 1 ? 0.86 : 0.64);
    const points = [start];
    const radii = [radius];
    const turn = stream.sign() * params.gnarl * span.length() * 0.12;
    for (const t of [0.24, 0.56, 0.8, 1]) {
      const point = start.clone().lerp(target, t);
      if (t < 1) {
        const lateral = t + Math.sin(Math.PI * t) * (params.spread - 0.85) * 0.26;
        point.x = start.x + span.x * lateral;
        point.z = start.z + span.z * lateral;
        point.y += span.y * (params.upBias - 0.5) * Math.sin(Math.PI * t * 2) * 0.26;
        point.addScaledVector(across, turn * (t < 0.5 ? 1 : -0.55));
      }
      points.push(point);
      radii.push(Math.max(0.009, radius * (1 - 0.88 * t ** 1.5)));
    }
    const limb = { points, radii, depth };
    branches.push(limb);
    tips.push({ position: target.clone(), direction: target.clone().sub(points.at(-2)).normalize(), depth, radius: radii.at(-1) });
    return limb;
  }

  // Space the leaders around the rim, then fork off the nearest leader for
  // each remaining pad. This keeps the underside open even at 12 masses.
  const supports = new Map();
  const limbs = Math.round(params.limbs);
  for (let i = 0; i < limbs; i++) {
    const pad = clusters[Math.floor(i * outer / limbs)];
    const at = 1 - 0.08 * i / (limbs - 1);
    supports.set(pad, grow(trunk, at, pad.center, 1, rng.fork(`leader-${i}`)));
  }
  const leaders = [...supports.keys()];
  for (const [i, pad] of clusters.entries()) {
    const stream = rng.fork(`support-${i}`);
    let parent = supports.get(pad);
    if (!parent) {
      const distance = (p) => p.center.distanceToSquared(pad.center);
      const closest = leaders.reduce((a, b) => distance(a) < distance(b) ? a : b);
      parent = grow(supports.get(closest), stream.range(0.32, 0.58), pad.center, 2, stream);
    }
    for (let depth = parent.depth + 1; depth <= Math.round(params.branchLevels); depth++) {
      const lobe = pad.lobes[1 + depth % 2];
      const target = pad.center.clone().lerp(lobe.center, stream.range(0.72, 1.18));
      parent = grow(parent, stream.range(0.46, 0.71), target, depth, stream);
    }
  }
  return { center, clusters, branches, tips };
}
