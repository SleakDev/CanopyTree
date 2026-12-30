import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;

// Grow the exposed scaffold directly. All side shoots start on the same
// Catmull-Rom curves used by the bark sweep, including on snapped parents.
export function growDeadwood(params, trunk, rng) {
  const { gnarl, breakage, crownHeight, crownWidth, crownSkew } = params;
  const fall = params.fallAngle / 90;
  const stout = params.twigProfile === 'stout';
  const twist = rng.fork('twist').sign();
  const height = params.trunkHeight;
  for (const [i, point] of trunk.points.entries()) {
    const t = i / (trunk.points.length - 1);
    const waist = smoothstep(t, 0.12, 0.45);
    point.x += waist * (twist * height * gnarl * 0.14 * Math.sin(7 * t) + fall * height * 0.62 * t);
    point.z += waist * height * gnarl * 0.085 * Math.sin(5 * t);
  }
  trunk.fork.copy(trunk.points.at(-1));
  const branches = [];
  const tips = [];
  const levels = Math.round(params.branchLevels);
  const limbs = Math.round(params.limbs);
  const bounds = new THREE.Box3().setFromPoints([trunk.fork]);

  function grow(start, span, radius, depth, stream, leader = false) {
    const shape = stream.fork('shape');
    const broken = shape.float() < breakage * (leader ? 1.35 : 0.88);
    const length = span.length();
    const cross = new THREE.Vector3(-span.z, 0, span.x).normalize();
    const turn = shape.sign() * length * (0.03 + gnarl * 0.12);
    const lift = length * (params.upBias - params.droop - 0.4) * 0.28;
    const points = [start];
    const radii = [radius];
    const endRadius = broken ? shape.range(0.48, 0.76) : stout && depth < levels ? 0.36 : 0.08;
    const reach = broken ? shape.range(0.48, 0.85) : 1;
    for (const t of [0.2, 0.43, 0.62, 0.84, 1]) {
      const point = start.clone().addScaledVector(span, t * reach);
      const kink = Math.sin(t * 6.8) + shape.range(-0.38, 0.38);
      point.addScaledVector(cross, turn * kink * reach);
      point.y += (lift * Math.sin(t * Math.PI) + turn * kink * 0.38) * reach;
      if (leader && fall) {
        // The fallen bole rests on the floor, while its lateral forks turn up.
        point.y = lerp(point.y, lerp(start.y, radius * 0.32, smoothstep(t, 0, 0.78)), fall);
      }
      point.y = Math.max(0.06, point.y);
      points.push(point);
      radii.push(Math.max(0.009, radius * lerp(1, endRadius, t ** 1.25)));
      bounds.expandByPoint(point);
    }
    const branch = { points, radii, depth, broken };
    branches.push(branch);
    const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.4);
    if (depth === levels || broken) {
      tips.push({ position: points.at(-1), direction: curve.getTangent(1), radius: radii.at(-1), depth, broken });
    }
    if (depth === levels) return;

    const count = broken ? 1 : depth === 1 ? 3 : 2;
    const phase = shape.range(0, TAU);
    for (let i = 0; i < count; i++) {
      const child = stream.fork(`twig-${i}`);
      const t = (stout ? 0.35 : 0.29) + (i + child.range(0.1, 0.8)) * 0.6 / count;
      const direction = curve.getTangent(t);
      const angle = phase + i * 2.4;
      const outward = new THREE.Vector3(Math.cos(angle), child.range(-0.42, 0.55), Math.sin(angle));
      direction.addScaledVector(outward, params.spread * child.range(0.72, 1.48));
      direction.y += params.upBias * 0.78 - params.droop * 0.32 + fall * 0.6;
      direction.setLength(length * reach * (stout ? child.range(0.44, 0.68) : child.range(0.35, 0.59)));
      const u = t * (radii.length - 1);
      const thickness = lerp(radii[Math.floor(u)], radii[Math.ceil(u)], u % 1);
      grow(curve.getPoint(t), direction, Math.max(0.013, thickness * (stout ? 0.76 : 0.62)), depth + 1, child);
    }
  }

  const yaw = rng.fork('yaw').range(-0.6, 0.6);
  for (let i = 0; i < limbs; i++) {
    const stream = rng.fork(`limb-${i}`);
    const angle = yaw + (i - 1) * TAU / (limbs - 1) + stream.range(-0.32, 0.32);
    const leader = i === 0;
    const reach = crownWidth * stream.range(0.32, 0.49) * (leader ? 0.18 : stout ? 1.18 : 1);
    const span = new THREE.Vector3(
      Math.cos(angle) * reach + crownSkew * crownWidth * 0.22,
      crownHeight * (leader ? 0.92 : stream.range(0.18, 0.53) + params.upBias * 0.27 - params.droop * 0.23),
      Math.sin(angle) * reach,
    );
    if (leader) span.x += fall * crownHeight;
    else span.x *= 1 - fall * 0.6;
    const start = trunk.fork.clone();
    start.y -= leader ? 0.1 * trunk.topRadius : stream.range(0.45, 1.05) * trunk.topRadius;
    const radius = trunk.topRadius * (leader ? 0.94 : stream.range(0.53, 0.76));
    grow(start, span, radius, 1, stream, leader);
  }
  const size = bounds.getSize(new THREE.Vector3());
  const crown = {
    center: bounds.getCenter(new THREE.Vector3()), clusters: [],
    halfW: Math.max(size.x, size.z) / 2, halfH: size.y / 2,
    crownBottom: bounds.min.y, crownTop: bounds.max.y, crownHeight: size.y,
  };
  return { species: 'deadwood', trunk, branches, tips, crown, tiers: [], needles: false, forkSleeve: true };
}

// Carve a closed recess through overlapping trunk and root surfaces together.
// Working on the final wood also gives remeshed trees the same dark interior.
export function weatherWood(geometry, trunk, params, noise) {
  const { position, normal, color } = geometry.attributes;
  const curve = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  const center = new THREE.Vector3();
  const height = trunk.fork.y;
  const radius = params.trunkRadius * (1 + params.taper) * 0.5;
  const deadwood = params.species === 'deadwood';
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const t = y / height;
    let shade = 1;
    if (deadwood && params.hollow && t > 0.2 && t < 0.83) {
      curve.getPoint(t, center);
      const dy = (t - 0.52) / 0.2;
      const dx = (x - center.x) / radius;
      const dz = (z - center.z) / radius;
      const d = Math.hypot((dx + 0.11 * Math.sin(dy * 3)) / 0.56, dy);
      const strength = params.hollow * smoothstep(dz, -0.75, 0.9) * (1 - smoothstep(dz, 1.38, 1.9));
      const cavity = 1 - smoothstep(d, 0.38, 1);
      const lip = Math.exp(-(((d - 1.05) / 0.21) ** 2));
      position.setZ(i, z + radius * strength * (lip * 0.22 - cavity * 0.91));
      shade += strength * (0.25 * lip - 0.97 * (1 - smoothstep(d, 0.66, 0.98)));
    }
    let moss = 0;
    if (params.moss > 0 && t < 1.6) {
      const patch = noise.n01(x * 3.4, y * 4.2, z * 3.4) + 0.22 * normal.getY(i) - 0.31 * t;
      moss = params.moss * smoothstep(patch + params.moss * 0.4, 0.51, 0.79) * (1 - smoothstep(t, 1, 1.6));
    }
    const light = shade * color.getX(i);
    const green = deadwood ? light : color.getY(i);
    const blue = deadwood ? light : color.getZ(i);
    color.setXYZ(i, light * (1 - moss * (deadwood ? 0.55 : 0.74)),
      green * (1 + moss * (deadwood ? 0.66 : 0.54)), blue * (1 - moss * 0.82));
  }
  if (deadwood && params.hollow) geometry.computeVertexNormals();
}
