import * as THREE from 'three';
import { Rng } from '../rng.js';

const TAU = Math.PI * 2;

// Keep the original bark stream and draw order for the five primary dimensions.
// Secondary forks use independent streams, so changing their count only adds tips.
export function buildRoots(params, trunk) {
  const rng = new Rng(`${params.seed}:bark`);
  const phase = rng.range(0, TAU);
  const roots = rng.fork('roots');
  const { species } = params;
  const radius = species === 'baobab' ? trunk.radii[0] : params.trunkRadius;
  const count = Math.round(params.rootLobes);
  const willow = species === 'willow';
  const palm = species === 'palm';
  const flare = 0.35 + 0.48 * params.rootFlare;
  const variation = params.rootVariation / 40;
  const exposure = (params.rootExposure - 50) / 50;
  const twist = THREE.MathUtils.degToRad(params.rootTwist);
  const buttress = params.buttressHeight / 100;
  const stem = buttress && new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  const stretch = Math.max(0, (params.rootLength - 100) / 150);
  const base = trunk.points[0];
  const chains = [];
  let maxThick = 0;
  let footprint = 0;

  function add(points, radii, secondary = false) {
    chains.push({ points, radii, secondary });
    for (const [i, p] of points.entries()) {
      footprint = Math.max(footprint, Math.hypot(p.x - base.x, p.z - base.z) + radii[i]);
    }
  }

  for (let i = 0; i < count; i++) {
    const angle = (TAU * i - phase) / count + roots.range(-0.16, 0.16) * (TAU / count) * variation;
    const thick = radius * roots.range(0.38, 0.5) * flare * (params.rootThickness / 100);
    const span = roots.range(1.35, 1.65);
    const reach = radius * (1.5 + (span - 1.5) * variation) * flare
      * (species === 'deadwood' ? 1.66 : willow ? 1.14 : 1) * (params.rootLength / 100);
    // Trained trunks can already be well off center at the usual root height.
    const ankleHeight = species === 'bonsai' ? Math.min(0.26, trunk.fork.y * 0.1)
      : palm ? 0.28 + radius * 0.21 : 0.4 + radius * 0.35;
    const ankle = ankleHeight * roots.range(0.82, 1.12);
    const top = ankle + Math.min(radius, species === 'bonsai' ? trunk.fork.y * 0.06 : Infinity) * roots.range(0.7, 1.0);
    maxThick = Math.max(maxThick, thick);

    const point = (distance, y, turn = 0) => new THREE.Vector3(
      base.x + Math.cos(angle + turn) * distance, y, base.z + Math.sin(angle + turn) * distance,
    );
    const toe = point(reach, thick * (0.12 + exposure * 0.68) * (1 - stretch * 0.58), twist);
    const nose = toe.clone().add(new THREE.Vector3(
      Math.cos(angle + twist) * 0.32, -0.2 - exposure * 0.68, Math.sin(angle + twist) * 0.32,
    ).multiplyScalar(thick));
    if (stretch) nose.y = -thick * 0.08;
    const points = [
      point(radius * 0.05, top),
      point(radius * 0.55, ankle * 0.7 + exposure * thick * 0.58),
      point(radius * 0.9, ankle * 0.25 + exposure * thick * 0.9, twist * 0.12),
    ];
    const radii = [thick * 0.15, thick, thick * 0.92];
    const shoulder = points[2];
    // Extra samples keep long roots curved instead of cutting a chord through
    // the trunk. Preserve the characteristic raised Deadwood elbow.
    if (species === 'deadwood') {
      const bend = roots.fork(`toe-${i}`).range(-0.22, 0.22) * reach;
      const elbow = point(reach * 0.68, thick * (0.86 + exposure * 0.72), twist * 0.54);
      elbow.x -= Math.sin(angle + twist * 0.54) * bend;
      elbow.z += Math.cos(angle + twist * 0.54) * bend;
      points.push(elbow);
      radii.push(thick * 0.65);
    }
    const toeWidth = (species === 'deadwood' ? 0.37 : willow ? 0.64 : 0.82) * (1 - stretch * 0.56);
    const tipWidth = (species === 'deadwood' ? 0.13 : willow ? 0.19 : 0.38) * (1 - stretch * 0.6);
    if (twist && species !== 'deadwood') {
      for (let j = 1; j < 6; j++) {
        const t = j / 6;
        const y = THREE.MathUtils.lerp(shoulder.y, toe.y, t);
        points.push(point(THREE.MathUtils.lerp(radius * 0.9, reach, t), y, twist * (0.12 + t * 0.88)));
        radii.push(thick * THREE.MathUtils.lerp(0.92, toeWidth, t));
      }
    }
    points.push(toe, nose);
    radii.push(thick * toeWidth, thick * tipWidth);
    add(points, radii);

    if (buttress) {
      // Raise a tapered fin from the existing shoulder. Start inside the
      // actual stem, including on leaning and fallen trunks.
      const height = Math.min(top + buttress * radius * 2.8, trunk.fork.y * 0.78);
      const anchor = stem.getPoint(height / trunk.fork.y);
      const ridge = shoulder.clone().lerp(toe, 0.38 * buttress);
      const crest = anchor.clone().lerp(ridge, 0.48);
      crest.addScaledVector(new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)), radius * 0.43);
      const width = thick * 0.72;
      const layers = Math.min(6, Math.ceil(anchor.distanceTo(ridge) / (width * 1.4)));
      for (let j = 0; j < layers; j++) {
        const t = 1 - buttress * (1 - j / layers);
        add([anchor.clone().lerp(points[0], t), crest.clone().lerp(points[1], t), ridge],
          [width * 0.45, width, width * 0.65], true);
      }
    }

    for (let n = i; n < Math.round(params.secondaryRoots); n += count) {
      const fork = roots.fork(`secondary-${n}`);
      const side = (Math.floor(n / count) % 2 ? -1 : 1) * (i % 2 ? -1 : 1);
      const at = fork.range(0.46, 0.78);
      const segment = 2 + at * (points.length - 4);
      const joint = points[Math.floor(segment)].clone().lerp(points[Math.ceil(segment)], segment % 1);
      const direction = angle + twist * at + side * fork.range(0.66, 1.18);
      const length = Math.max(radius, reach) * fork.range(0.46, 0.74);
      const width = Math.max(thick * fork.range(0.48, 0.64), reach * 0.055);
      const tip = joint.clone();
      const child = [joint];
      for (let j = 1; j <= 3; j++) {
        const turn = direction + side * fork.range(-0.28, 0.28);
        tip.x += Math.cos(turn) * length / 3;
        tip.z += Math.sin(turn) * length / 3;
        tip.y = j === 3 ? -width * 0.14 : width * (0.6 + exposure * 0.55) * (1 - j / 3);
        child.push(tip.clone());
      }
      add(child, [width, width * 0.9, width * 0.66, width * 0.32], true);
    }
  }
  // Keep the original studio composition for existing looks.
  const extended = params.rootLength > 100 || params.rootThickness > 100
    || params.rootVariation > 40 || params.secondaryRoots > 0;
  return { phase, chains, maxThick, footprint, clearance: extended ? footprint : 0 };
}
