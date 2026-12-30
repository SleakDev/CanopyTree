import * as THREE from 'three';

// Keep the editable recipe intact. The worker receives these dimensions
// already resolved, just like the skeleton used for foliage on the main thread.
export function atAge(p) {
  const age = ((p.age ?? 50) - 50) / 50;
  if (!age) return p;
  const young = Math.max(0, -age);
  const old = Math.max(0, age);
  const density = 1 - 0.63 * young - 0.32 * old;
  return {
    ...p,
    trunkHeight: p.trunkHeight * (1 - 0.44 * young + 0.08 * old),
    trunkRadius: p.trunkRadius * (1 - 0.77 * young + 0.55 * old),
    taper: p.taper + (0.82 - p.taper) * young - 0.12 * p.taper * old,
    lean: p.lean * (1 - 0.65 * young),
    rootFlare: p.rootFlare * (1 - 0.87 * young) + (2 - p.rootFlare) * old * 0.5,
    barkRidge: p.barkRidge * (1 - 0.83 * young) + (1 - p.barkRidge) * old,
    gnarl: p.gnarl * (1 - 0.85 * young) + (1 - p.gnarl) * old * 0.78,
    limbs: Math.round(p.limbs + (2 - p.limbs) * young),
    branchLevels: Math.round(p.branchLevels + (2 - p.branchLevels) * young),
    spread: p.spread * (1 - 0.38 * young + 0.12 * old),
    crownWidth: p.crownWidth * (1 - 0.67 * young + 0.18 * old),
    crownHeight: p.crownHeight * (1 - 0.50 * young - 0.08 * old),
    leafDensity: p.leafDensity * density,
    leafSize: p.leafSize * (1 - 0.34 * young),
    blossomSize: p.blossomSize * (1 - 0.38 * young),
    frondCount: Math.max(5, Math.round(p.frondCount * (1 - 0.45 * young - 0.22 * old))),
    palmCoconuts: p.palmCoconuts && young < 0.6,
    breakage: p.breakage * (1 - 0.55 * young) + (1 - p.breakage) * old * 0.46,
    budCover: p.budCover * (1 - 0.55 * old),
  };
}

// Old lower limbs have snapped off. Attach to the bark spline below the
// fork, without adding leaf sites or shifting the seed streams of live limbs.
export function addSnags(skeleton, params, rng) {
  if (!(params.age > 60) || params.species === 'palm' || params.species === 'deadwood') return;
  const { trunk, branches, needles } = skeleton;
  const curve = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  const phase = rng.range(0, Math.PI * 2);
  for (let i = 0; i < 3; i++) {
    const growth = THREE.MathUtils.smoothstep(params.age, 60 + i * 12, 82 + i * 9);
    if (!growth) break;
    const t = (needles ? 0.31 : 0.73) - i * (needles ? 0.047 : 0.13);
    const start = curve.getPoint(t);
    const angle = phase + i * 2.4;
    const length = params.trunkRadius * rng.range(1.7, 2.35) * growth;
    const reach = new THREE.Vector3(Math.cos(angle), rng.range(0.12, 0.45), Math.sin(angle));
    const elbow = start.clone().addScaledVector(reach, length * 0.65);
    reach.applyAxisAngle(new THREE.Vector3(0, 1, 0), rng.sign() * 0.35);
    reach.y += 0.46;
    const end = elbow.clone().addScaledVector(reach, length * 0.35);
    const radius = length * 0.105;
    branches.push({
      points: [start, elbow, end], radii: [radius, radius * 0.72, radius * 0.53],
      depth: 1, broken: true, snag: true,
    });
  }
}
