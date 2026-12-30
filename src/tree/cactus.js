import * as THREE from 'three';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const polar = a => new THREE.Vector3(Math.cos(a), 0, Math.sin(a));

// Keep the path and cross section independent of tessellation. Both the
// smooth mesh and the spine sites use the same frame along each stem.
function section(stem, t) {
  const center = stem.curve.getPoint(t);
  const tangent = stem.curve.getTangent(t);
  // The rosette tips turn down past horizontal. Project the blade's width
  // axis onto the section so its two edges never swap sides at the bend.
  const x = stem.form === 'rosette'
    ? stem.across.clone().addScaledVector(tangent, -stem.across.dot(tangent)).normalize()
    : tangent.clone().cross(stem.across).normalize();
  const z = x.clone().cross(tangent);
  let width = 1;
  if (stem.form === 'pad' || stem.form === 'barrel') {
    const u = stem.grounded ? 0.1 + t * 0.9 : t;
    width = Math.sqrt(4 * u * (1 - u)) * (stem.form === 'pad' ? 0.82 + 0.32 * t : 1);
  } else if (stem.form === 'rosette') {
    width = (0.62 + 0.62 * Math.sin(t * Math.PI)) * (1 - t ** 1.55);
  } else {
    const cap = Math.max(0, 1 - (1 - t) / stem.cap);
    width = (0.89 + 0.11 * Math.sin(t * Math.PI)) * Math.sqrt(1 - cap * cap);
  }
  return { center, tangent, x, z, radius: stem.radius * width };
}

function surface(stem, row, angle, ridge) {
  const radius = row.radius * (1 - stem.relief * ridge);
  const fold = stem.form === 'rosette' ? 0.35 * Math.cos(angle) ** 2 : 0;
  return row.center.clone().addScaledVector(row.x, radius * Math.cos(angle))
    .addScaledVector(row.z, radius * (Math.sin(angle) * stem.flatness + fold));
}

export function growCactus(p, rng) {
  const form = p.cactusForm;
  const count = Math.round(p.stemCount);
  const stems = [];
  const contacts = [];
  const bounds = new THREE.Box3();
  const phase = rng.range(-0.35, 0.35);
  const h = p.trunkHeight;
  const r = p.trunkRadius;
  const pad = form === 'pad';
  const rosette = form === 'rosette';
  const barrel = form === 'barrel';
  const paired = form === 'arms' && p.armLayout === 'paired';
  const lean = new THREE.Vector3(p.lean * h * 0.23, 0, 0);
  let footprint = 0;

  for (let i = 0; i < count; i++) {
    const stream = rng.fork(`stem-${i}`);
    const rank = i / count;
    const a = phase + (i - 1) * (paired && i === 2 ? 3.08 : 2.4) + stream.range(-0.35, 0.35) * p.gnarl;
    const dir = polar(a);
    let across = polar(a + Math.PI / 2);
    let radius = r;
    let depth = 0;
    let points;
    if (pad) {
      // Give every pad at this level one child before adding the second.
      const level = Math.floor(Math.log2(i + 1));
      const parents = Math.max(1, 2 ** (level - 1));
      const slot = i + 1 - 2 ** level;
      const parentIndex = slot % parents;
      const parent = i ? stems[parents - 1 + parentIndex] : null;
      depth = parent ? parent.depth + 1 : 0;
      const side = (slot < parents ? 1 : -1) * (parentIndex % 2 ? -1 : 1);
      const angle = phase + stream.range(-0.93, 0.93) * p.gnarl;
      across = polar(angle + Math.PI / 2);
      radius *= 0.84 ** depth * stream.range(0.88, 1.1);
      const height = h * 0.39 * 0.86 ** depth;
      const start = parent ? parent.curve.getPoint(0.77) : new THREE.Vector3(0, -0.05, 0);
      const end = start.clone().addScaledVector(up, height).addScaledVector(lean, 0.36);
      if (parent) {
        const outward = Math.sign(parent.fork.x) * 0.21;
        const slope = depth === 1 ? side * 0.83 : side * 0.58 + outward;
        end.addScaledVector(polar(angle), slope * height * p.spread);
        end.y += stream.range(-0.32, 0.21) * height * p.gnarl;
      }
      points = [start, start.clone().lerp(end, 0.5), end];
    } else if (rosette) {
      const start = new THREE.Vector3(0, -0.06, 0);
      const reach = h * p.spread * (0.09 + 1.14 * rank) * stream.range(0.89, 1.1);
      const rise = h * (1 - rank * 0.88) * stream.range(0.91, 1.05);
      radius *= 0.5 + rank * 0.64;
      points = [start, ...[0.36, 0.74, 1].map(t => start.clone()
        .addScaledVector(dir, reach * t ** 1.38).addScaledVector(lean, t * rise / h)
        .addScaledVector(up, rise * t + Math.sin(t * Math.PI) * reach * 0.19))];
    } else if (i && form === 'arms') {
      depth = 1;
      radius *= stream.range(0.57, 0.79);
      const at = paired && i <= 2 ? 0.59 - 0.1 * i : 0.28 + (i * 0.37 % 1) * 0.34 + stream.range(-0.08, 0.08) * p.gnarl;
      const start = stems[0].curve.getPoint(at);
      const reach = (r * 1.7 + h * 0.13) * p.spread * stream.range(0.9, 1.18);
      const rise = (h - start.y) * (paired ? stream.range(0.54, 0.63) : stream.range(0.58, 0.92));
      points = [[0, 0], [0.54, 0.02], [0.88, 0.13], [0.99, 0.37], [1, 0.71], [1.02, 1]]
        .map(([x, y]) => start.clone().addScaledVector(dir, x * reach)
          .addScaledVector(up, y * rise).addScaledVector(lean, y * rise / h));
    } else {
      const height = i ? h * stream.range(0.48, 0.94) * (1 - 0.3 * rank) : h;
      if (i) radius *= barrel ? stream.range(0.32, 0.59) : stream.range(0.61, 0.93);
      const space = i ? r * (barrel ? 1.43 : 1.85 * Math.sqrt(i)) * p.spread : 0;
      const start = dir.clone().multiplyScalar(space).setY(-height * (barrel ? 0.09 : 0.025));
      const sway = stream.range(-0.06, 0.06) * p.gnarl * height;
      points = [0, 0.27, 0.59, 1].map(t => start.clone().addScaledVector(up, (height - start.y) * t)
        .addScaledVector(lean, t * height / h)
        .addScaledVector(dir, (i ? t * height * 0.12 * p.spread : 0) + Math.sin(t * Math.PI) * sway));
    }
    const grounded = depth === 0;
    const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.4);
    const stem = {
      form, points, curve, across, radius, depth, grounded, fork: points.at(-1), topRadius: 0,
      cap: Math.min(0.38, radius / curve.getLength() * 1.2),
      flatness: pad ? 0.33 : rosette ? 0.26 : 1,
      relief: p.ribDepth * (pad || rosette ? 0.0008 : 0.0035),
      ribs: Math.round(p.ribCount), shade: stream.range(0.84, 1.13),
    };
    stem.radii = points.map((_, j) => section(stem, j / (points.length - 1)).radius);
    stems.push(stem);
    for (const point of points) bounds.expandByPoint(point);
    if (grounded) {
      const { x, z } = points[0];
      footprint = Math.max(footprint, Math.hypot(x, z) + radius);
      if (!rosette || i === 0) contacts.push({ x, z, width: radius * 6, depth: radius * 4 });
    }
  }
  const size = bounds.getSize(new THREE.Vector3());
  return {
    species: 'cactus', stems, trunk: stems[0], branches: stems.slice(1), tips: [], tiers: [],
    forkSleeve: false, needles: false,
    roots: { phase, footprint, clearance: footprint, contacts, chains: [] },
    crown: {
      center: bounds.getCenter(new THREE.Vector3()), clusters: [], halfW: Math.max(size.x, size.z) / 2 + r,
      halfH: size.y / 2, crownBottom: 0, crownTop: bounds.max.y,
    },
  };
}

export function cactusGeometry(stem, p) {
  const quality = p.voxelize && stem.depth <= p.voxelDepth ? 1 : p.quality / 100;
  const sides = stem.ribs * (2 + Math.round(quality * 4));
  const rows = 12 + Math.round(quality * 24);
  const positions = [], colors = [], indices = [], uvs = [];
  let previous;
  for (let i = 0; i <= rows; i++) {
    // Concentrate rings near the dome to keep the caps rounded at low detail.
    const t = 0.5 - 0.5 * Math.cos(i * Math.PI / rows);
    const row = section(stem, t);
    const start = positions.length / 3;
    const pole = row.radius < 1e-8;
    for (let j = 0; j < (pole ? 1 : sides); j++) {
      const angle = TAU * j / sides;
      const ridge = (1 - Math.cos(angle * stem.ribs)) * 0.5;
      const point = surface(stem, row, angle, ridge);
      const light = stem.shade * (0.56 + 0.63 * t) * (1 - ridge * stem.relief * 1.9);
      positions.push(point.x, point.y, point.z);
      colors.push(light * (0.7 + t * 0.56), light, light * (1.12 - t * 0.38));
      uvs.push(j / sides, t);
    }
    // Use a single shared vertex at each tapered tip. Collapsed rings leave
    // zero-area faces and inconsistent normals on the snow and voxel meshes.
    if (i) {
      for (let j = 0; j < sides; j++) {
        const next = (j + 1) % sides;
        if (pole) indices.push(previous + j, start, previous + next);
        else if (start - previous === 1) indices.push(previous, start + j, start + next);
        else indices.push(previous + j, start + j, start + next, previous + j, start + next, previous + next);
      }
    } else if (!pole) {
      for (let j = 1; j < sides - 1; j++) indices.push(0, j, j + 1);
    }
    previous = start;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function cactusSpines(out, p, { stems }, rng) {
  if (!p.spineLength) return;
  for (const [i, stem] of stems.entries()) {
    const stream = rng.fork(i);
    const rows = Math.min(21, Math.ceil(stem.curve.getLength() / stem.radius * 1.6) + (stem.form === 'barrel' ? 9 : 4));
    const rosette = stem.form === 'rosette';
    for (let j = 1; j < rows; j++) {
      const t = stem.form === 'barrel' ? 0.5 - 0.5 * Math.cos(j * Math.PI / rows) : j / rows;
      const row = section(stem, t);
      const n = rosette ? 2 : stem.ribs;
      for (let k = 0; k < n; k++) {
        const keep = stream.float() * 100 < p.spineDensity;
        const length = p.spineLength / 100 * stream.range(0.73, 1.16) * Math.min(1, stem.radius * 4);
        if (!keep || row.radius < length * 0.36) continue;
        const angle = TAU * k / n;
        const site = surface(stem, row, angle, 0);
        if (site.y < length) continue;
        const normal = row.x.clone().multiplyScalar(Math.cos(angle))
          .addScaledVector(row.z, Math.sin(angle) / stem.flatness).normalize();
        // Sink the base into the stem even when a coarse mesh rounds a rib.
        const inset = Math.min(row.radius * stem.flatness * 0.45, Math.max(length * 0.54, row.radius * 0.08));
        const base = site.clone().addScaledVector(normal, -inset);
        if (stem.form === 'barrel') normal.addScaledVector(row.tangent, t * 1.65 - 0.67).normalize();
        const tip = site.clone().addScaledVector(normal, length).addScaledVector(row.tangent, length * 0.46);
        out.stem([base, tip], length * 0.21, '#ffce6c', 0.015);
        if (!rosette) {
          const lower = site.clone().addScaledVector(normal, length * 0.68).addScaledVector(row.tangent, -length * 0.36);
          out.stem([base, lower], length * 0.14, '#e1a756', 0.015);
        }
      }
    }
  }
}

export function cactusBlooms(out, p, { stems }, rng) {
  const progress = p.seasonProgress / 100;
  const loss = p.season === 'winter' ? progress : p.season === 'dry' ? 0.75 * progress : 0;
  const count = Math.round(p.cactusBlooms * (1 - loss));
  const order = stems.map(stem => ({ stem, rank: stem.fork.y * rng.range(0.95, 1.05) }))
    .sort((a, b) => b.rank - a.rank);
  for (let i = 0; i < count; i++) {
    const { stem } = order[i % order.length];
    const stream = rng.fork(i);
    const layer = Math.floor(i / order.length);
    const crown = stem.form === 'barrel' && count > stems.length * 2;
    const angle = (crown ? i * TAU / count : layer * 2.4) + stream.range(-0.1, 0.1);
    const t = crown ? 0.94 : layer ? Math.max(0.68, 1 - stem.cap * Math.sqrt(layer) * 0.35) : 1;
    const row = section(stem, t);
    const point = surface(stem, row, angle, (1 - Math.cos(angle * stem.ribs)) * 0.5);
    const size = p.cactusBloomSize / 100 * stream.range(0.78, 1.12) * Math.min(1, stem.radius * 4);
    const center = point.clone().addScaledVector(up, size * 0.08);
    out.stem([row.center.clone().addScaledVector(row.tangent, -size * 0.61), center], size * 0.24, '#74933b');
    const hue = (p.petalHue + stream.range(-7, 7)) / 360;
    for (let j = 0; j < 14; j++) {
      const inner = j >= 7;
      const radial = polar(j * TAU / 7 + angle + (inner ? 0.45 : 0));
      const color = new THREE.Color().setHSL(hue, 0.94, inner ? 0.69 : 0.57, THREE.SRGBColorSpace);
      const axis = radial.clone().addScaledVector(up, inner ? 1.35 : 0.53).normalize();
      const rotation = new THREE.Quaternion().setFromUnitVectors(up, axis);
      out.lathe(center, size * (inner ? 0.83 : 1.13), [
        [0, 0, color], [0.18, 0.32, color], [0.28, 0.71, color],
        [0.19, 0.9, color], [0, 1, color.clone().multiplyScalar(1.32)],
      ], 6 + Math.round(p.quality * 0.04), rotation);
    }
    out.lathe(center, size, [[0, 0, '#ce7118'], [0.28, 0.48, '#f9a620'], [0.23, 0.65, '#ffda37'], [0, 0.74, '#ffeb7a']]);
  }
}
