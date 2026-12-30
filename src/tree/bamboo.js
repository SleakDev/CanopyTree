import * as THREE from 'three';

const TAU = Math.PI * 2;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

// Each cane has a permanent place on a sunflower spiral. Adding a cane
// leaves the existing stems, nodes and branch streams untouched.
export function growBamboo(p, rng) {
  const canes = [];
  const branches = [];
  const tips = [];
  const bounds = new THREE.Box3();
  const phase = rng.range(0, TAU);
  const age = (p.age - 50) / 50;
  const height = p.caneHeight * (1 + age * (age < 0 ? 0.56 : 0.1));
  const radius = p.caneDiameter / 200 * (1 + age * (age < 0 ? 0.65 : 0.24));
  let footprint = 0;

  function shoot(base, direction, length, width, depth, cluster) {
    const points = [base];
    for (const t of [0.36, 0.72, 1]) {
      const pt = base.clone().addScaledVector(direction, length * t);
      pt.y += length * t * (0.35 - (0.16 + p.droop * 0.52) * t);
      points.push(pt);
      bounds.expandByPoint(pt);
    }
    const branch = { points, radii: [width, width * 0.73, width * 0.46, width * 0.19], depth, cluster };
    branches.push(branch);
    tips.push({ position: points[3], direction: points[3].clone().sub(points[2]).normalize(), depth, radius: width * 0.19 });
    return branch;
  }

  for (let i = 0; i < Math.round(p.caneCount); i++) {
    const stream = rng.fork(`cane-${i}`);
    const angle = phase + goldenAngle * i + stream.range(-0.14, 0.14);
    const distance = Math.sqrt(i) * (radius * 1.6 + p.caneSpacing / 100);
    const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const base = outward.clone().multiplyScalar(distance);
    const h = height * (i ? stream.range(THREE.MathUtils.lerp(0.62, 0.83, p.caneUniformity / 100), 0.98) : 1);
    const r = radius * (i ? stream.range(0.7, 1.03) : 1);
    const nodes = Math.max(3, Math.round(p.caneSegments * h / height));
    const fan = i ? stream.range(0.07, 0.26) * p.caneFan / 100 : 0;
    const bend = stream.range(-0.045, 0.045) * p.gnarl;
    const yaw = stream.range(0, TAU);
    const points = [];
    const radii = [];
    footprint = Math.max(footprint, distance + r);
    for (let j = 0; j <= nodes; j++) {
      const t = j / nodes;
      const center = base.clone().addScaledVector(outward, fan * h * t ** 1.25);
      center.x += h * (p.lean * 0.44 * t * t + bend * Math.sin(t * 5));
      center.y = t * h;
      const width = r * (1 - (1 - p.taper) * t ** 2.4);
      points.push(center);
      radii.push(width);
      if (t < p.sprayStart / 100 && j !== nodes) continue;
      const joint = stream.fork(`joint-${j}`);
      const a = yaw + j * goldenAngle + joint.range(-0.36, 0.36);
      const direction = new THREE.Vector3(Math.cos(a), 0.18 + p.upBias * 0.95, Math.sin(a)).normalize();
      const length = Math.min(1.65, h * 0.24) * p.spread * joint.range(0.67, 1.12) * (1 - t ** 5 * 0.54);
      const cluster = i * 32 + j;
      const twig = shoot(center, direction, length, width * 0.28, 1, cluster);
      if (j === nodes) {
        const crest = new THREE.Vector3(-direction.x, 0.85, -direction.z).normalize();
        shoot(center, crest, length * 0.96, width * 0.23, 1, cluster);
      }
      for (const side of [-1, 1]) {
        const offshoot = a + side * joint.range(0.62, 1.35);
        const aim = new THREE.Vector3(Math.cos(offshoot), joint.range(0.16, 0.72), Math.sin(offshoot)).normalize();
        shoot(twig.points[side === 1 ? 1 : 2], aim, length * joint.range(0.39, 0.63), width * 0.13, 2, cluster);
      }
    }
    canes.push({ points, radii, fork: points.at(-1), topRadius: radii.at(-1), shade: stream.range(0.75, 1.15) });
  }
  const size = bounds.getSize(new THREE.Vector3());
  return {
    species: 'bamboo', trunk: canes[0], canes, branches, tips, tiers: [], forkSleeve: false, needles: false,
    roots: { phase, footprint, clearance: footprint, chains: [], maxThick: 0 },
    crown: {
      center: bounds.getCenter(new THREE.Vector3()), clusters: [],
      halfW: Math.max(size.x, size.z) * 0.5, halfH: size.y * 0.5,
      crownBottom: bounds.min.y, crownTop: bounds.max.y,
    },
  };
}

// A shallow constriction below a pale raised collar gives each node a
// silhouette even in untextured exports. Ring centers match the shoot bases.
export function caneGeometry(cane, p) {
  const sides = p.voxelize ? 18 : 7 + Math.round(p.quality * 0.13);
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const { points, radii } = cane;
  const step = points[1].y;
  function ring(center, radius, shade, gold = 0) {
    const start = positions.length / 3;
    for (let k = 0; k < sides; k++) {
      const angle = TAU * k / sides;
      const light = shade * cane.shade * (0.94 + 0.06 * Math.cos(angle * 5));
      positions.push(center.x + Math.cos(angle) * radius, center.y, center.z + Math.sin(angle) * radius);
      colors.push(light * (1 + gold), light, light * (1 - gold * 0.45));
      uvs.push(0.5 + Math.cos(angle) * 0.39, center.y * 0.23);
      if (!start) continue;
      const a = start + k;
      const b = start + (k + 1) % sides;
      indices.push(a - sides, a, b, a - sides, b, b - sides);
    }
  }
  ring(points[0].clone().setY(-0.02), radii[0], 0.54);
  for (let j = 1; j < points.length; j++) {
    const r = radii[j];
    const band = Math.min(0.12, r * 0.54 / step);
    const sample = t => points[j - 1].clone().lerp(points[j], t);
    ring(sample(0.48), (radii[j - 1] + r) * 0.47, 1.09);
    ring(sample(1 - band * 1.35), r, 0.94);
    ring(sample(1 - band), r * 1.02, 0.32);
    ring(sample(1 - band * 0.65), r * 1.14, 1.38, 0.57);
    ring(points[j], r * 1.12, 1.62, 0.47);
    if (j + 1 < points.length) ring(points[j].clone().lerp(points[j + 1], band * 0.41), r, 0.76);
  }
  const last = positions.length / 3 - sides;
  for (let k = 1; k < sides - 1; k++) {
    indices.push(0, k, k + 1, last, last + k + 1, last + k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function bambooAnchors(anchors, skeleton, p, rng) {
  for (const branch of skeleton.branches) {
    const { points, cluster } = branch;
    for (let j = 1; j < points.length; j++) {
      const axis = points[j].clone().sub(points[j - 1]).normalize();
      const tilt = rng.range(0.21, 0.74);
      const normal = new THREE.Vector3(-axis.x * tilt, 1, -axis.z * tilt).normalize();
      const flow = axis.applyAxisAngle(normal, (j % 2 ? 1 : -1) * rng.range(0.28, 0.93));
      flow.y -= 0.18 + p.leafDroop * 0.6;
      anchors.push({
        position: points[j], normal, flow: flow.normalize(), cluster, kind: 'bamboo',
        size: rng.range(0.72, 1.23), hueShift: rng.range(-8, 8), exposureOffset: 0.09,
        leafCount: Math.max(1, Math.round(p.leafDensity * (j === 3 ? 5 : 2))),
      });
    }
  }
}
