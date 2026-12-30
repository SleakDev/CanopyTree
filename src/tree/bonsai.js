import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;

// Train the leader above the root flare. The alternating shelves attach to
// this spline at different heights, so there is no single fork to patch.
export function growBonsai(p, trunk, rng) {
  const h = p.trunkHeight;
  const width = p.crownWidth * 0.5;
  const bend = p.trunkBend / 100;
  const cascade = p.cascade / 100;
  const side = p.crownSkew < 0 ? -1 : 1;
  const sweep = Math.abs(p.crownSkew);
  const count = Math.round(p.puffs);
  const arms = Math.min(count - 1, Math.round(p.limbs));
  const clusters = [];
  const branches = [];
  const tips = [];
  const sign = rng.sign();

  for (const [i, point] of trunk.points.entries()) {
    const t = i / (trunk.points.length - 1);
    const training = smoothstep(t, 0.13, 0.35);
    point.x += h * training * (bend * 0.235 * Math.sin((t - 0.12) * TAU * (p.bendFrequency / 100)) + p.lean * 0.31 * t);
    point.z += h * training * bend * sign * 0.065 * Math.sin(t * TAU);
    trunk.radii[i] *= 1 - 0.41 * t ** 1.4;
  }
  trunk.fork = trunk.points.at(-1).clone();
  trunk.topRadius = trunk.radii.at(-1);

  function pad(center, scale, stream) {
    const radius = width * scale * Math.sqrt(6 / count) * stream.range(0.93, 1.08) * (p.padWidth / 100);
    const thickness = Math.min(h * 0.15, radius * (0.14 + p.padDepth * 0.005));
    const radii = new THREE.Vector3(radius, thickness, radius * stream.range(0.68, 0.89));
    const lobes = [{ center, radii }];
    for (const s of [-1, 1]) {
      const offset = new THREE.Vector3(s * (0.48 + p.scallop * 0.26),
        stream.range(-0.33, 0.18), stream.range(-0.45, 0.45)).multiply(radii);
      lobes.push({
        center: center.clone().add(offset),
        radii: radii.clone().multiplyScalar(stream.range(0.56, 0.81)),
      });
    }
    clusters.push({ center, radii, lobes, phase: stream.range(0, TAU) });
  }

  function limb(parent, at, offset, depth, stream, fall = 0) {
    const curve = new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', depth === 1 ? 0.45 : 0.4);
    const start = curve.getPoint(at);
    const u = at * (parent.radii.length - 1);
    const radius = lerp(parent.radii[Math.floor(u)], parent.radii[Math.ceil(u)], u % 1) * (depth === 1 ? 0.63 : 0.55);
    const points = [start];
    const radii = [radius];
    const reach = offset.length();
    const turn = stream.sign() * p.gnarl * reach * 0.16;
    const across = new THREE.Vector3(-offset.z, 0, offset.x).normalize();
    for (const t of [0.22, 0.5, 0.78, 1]) {
      const pt = start.clone().addScaledVector(offset, t);
      pt.addScaledVector(across, turn * Math.sin(t * TAU));
      pt.y += reach * Math.sin(t * Math.PI) * (0.23 * p.upBias - 0.18 * p.droop + fall * 0.15);
      pt.y += reach * Math.sin(t * TAU) * p.gnarl * 0.072;
      pt.y = Math.max(h * 0.09, pt.y);
      points.push(pt);
      radii.push(Math.max(0.006, radius * (1 - 0.86 * t ** 1.4)));
    }
    const branch = { points, radii, depth };
    branches.push(branch);
    tips.push({ position: points[4], direction: points[4].clone().sub(points[3]).normalize(), depth, radius: radii[4] });
    return branch;
  }

  pad(trunk.fork.clone(), 0.32, rng.fork('apex'));
  for (let i = 0; i < count - 1; i++) {
    const stream = rng.fork(`shelf-${i}`);
    const rank = i % arms;
    const level = rank / (arms - 1);
    const primary = i < arms;
    const axis = rank % 2 ? -side : side;
    const length = width * (0.7 - 0.3 * level) * p.spread * stream.range(0.88, 1.09);
    const fall = rank === 0 ? cascade : 0;
    const offset = new THREE.Vector3(
      length * (lerp(axis, side, sweep ** 1.5) + side * (sweep * 0.28 + fall * 0.64)),
      h * (0.13 - p.droop * 0.11 - fall * 0.56),
      length * stream.range(-0.37, 0.32),
    );
    const at = 0.36 + level * 0.47 + fall * 0.24 + stream.range(-0.024, 0.024);
    let branch;
    if (primary) {
      branch = limb(trunk, at, offset, 1, stream, fall);
    } else {
      const back = Math.floor(i / arms) % 2 ? -1 : 1;
      offset.set(length * axis * 0.16, h * stream.range(0.03, 0.17), back * length * 0.7);
      branch = limb(branches[rank], stream.range(0.35, 0.68), offset, 2, stream);
    }
    pad(branch.points.at(-1), (primary ? 0.32 : 0.22) * (1 - level * 0.27), stream);
  }
  const supports = branches.slice();
  for (const [i, support] of supports.entries()) {
    const stream = rng.fork(`twig-${i}`);
    const pad = clusters[i + 1];
    let parent = support;
    for (let depth = support.depth + 1; depth <= Math.round(p.branchLevels); depth++) {
      const at = stream.range(0.52, 0.77);
      const curve = new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', 0.4);
      const target = pad.lobes[1 + depth % 2].center;
      parent = limb(parent, at, target.clone().sub(curve.getPoint(at)), depth, stream);
    }
  }
  const center = new THREE.Box3().setFromPoints(clusters.map(c => c.center)).getCenter(new THREE.Vector3());
  return { center, clusters, branches, tips };
}
