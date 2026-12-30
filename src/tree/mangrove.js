import * as THREE from 'three';

const TAU = Math.PI * 2;

// The crown stays at the authored fork height. Lift the underside of the
// trunk and round it into the hub where the first set of stilts originates.
export function growStilts(p, trunk, rng) {
  const phase = rng.range(0, TAU);
  const count = Math.round(p.rootLobes);
  const lift = p.stiltHeight / 100;
  const variation = p.rootVariation / 100;
  const twist = THREE.MathUtils.degToRad(p.rootTwist);
  const span = (p.trunkHeight * 0.42 + p.trunkRadius * 1.5) * p.rootLength / 100;
  const chains = [];
  const contacts = [];
  let footprint = 0;
  for (const [i, point] of trunk.points.entries()) {
    point.y = THREE.MathUtils.lerp(point.y, trunk.fork.y, lift);
    if (i === 0) trunk.radii[i] *= 0.08;
    if (i === 1) trunk.radii[i] *= 0.96;
  }
  const stem = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);

  function arch(start, angle, length, radius, depth, stream) {
    const bow = stream.range(-0.19, 0.19) * variation;
    const arching = p.rootArch / 100 * (1 + stream.range(-0.37, 0.23) * variation);
    const elbow = stream.range(-0.12, 0.12) * variation;
    const kink = stream.range(-0.15, 0.15) * variation;
    const points = [start];
    // Finish vertically through the clipping plane. The end cap stays
    // underground even on coarse meshes and the foot shadow stays centered.
    for (const t of [0.19, 0.4, 0.64, 0.85, 1]) {
      const arc = Math.sin(Math.PI * t);
      const wave = Math.sin(TAU * t);
      const a = angle + twist * t * (depth === 1 ? 1 : 0.38) + bow * arc + kink * wave;
      const reach = length * (t + arc * (0.08 + arching * 0.17) + elbow * wave);
      const point = start.clone();
      point.x += reach * Math.cos(a);
      point.z += reach * Math.sin(a);
      point.y = start.y * (1 - t + arc * (0.04 + arching * 0.31) - elbow * wave);
      points.push(point);
    }
    const foot = points.at(-1);
    points.push(foot.clone().setY(-radius * 0.85));
    const radii = [0.98, 1, 0.76, 0.55, 0.38, 0.55, 0.74].map(f => f * radius);
    chains.push({ points, radii, depth, stilt: true });
    contacts.push({ x: foot.x, z: foot.z, width: radius * 4.6, depth: radius * 3.5 });
    footprint = Math.max(footprint, Math.hypot(foot.x, foot.z) + radius);
  }

  for (let i = 0; i < count; i++) {
    const stream = rng.fork(`stilt-${i}`);
    const angle = phase + (i + stream.range(-0.33, 0.33) * variation) * TAU / count;
    const at = 0.1 + (i % 3) * 0.14 + stream.range(0, 0.18) * variation;
    const length = span * (1 + stream.range(-0.46, 0.46) * variation);
    const radius = p.trunkRadius * (0.48 + stream.range(-0.09, 0.09) * variation) * p.rootThickness / 100;
    arch(stem.getPoint(at), angle, length, radius, 1, stream);
  }
  for (let i = 0; i < Math.round(p.secondaryRoots); i++) {
    const stream = rng.fork(`split-${i}`);
    const parent = chains[i % count];
    const curve = new THREE.CatmullRomCurve3(parent.points, false, 'catmullrom', 0.4);
    const at = 0.62 - p.forkHeight * 0.0039 + stream.range(-0.06, 0.06);
    const start = curve.getPoint(at);
    const side = Math.floor(i / count) % 2 ? -1 : 1;
    const angle = Math.atan2(start.z, start.x) + side * stream.range(0.74, 1.42);
    arch(start, angle, span * stream.range(0.29, 0.53), parent.radii[1] * 0.5, 2, stream);
  }
  return { phase, chains, contacts, footprint, clearance: footprint };
}
