import * as THREE from 'three';
import { fallenFruit, orchardFruit } from './fruit.js';
import { cactusSpines, cactusBlooms } from './cactus.js';
import { fantasyDetails } from './fantasy.js';
import { PARAM_GROUPS, controlsForSpecies } from '../state.js';
import { applyBarkBend, applyBarkWind } from './bark.js';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const group = PARAM_GROUPS.find(item => item.id === 'details');

// One indexed, vertex-painted mesh per detail type. Build at tree coordinates
// so the studio bend field and the exported skeleton use the same attachments.
function batch(name, params) {
  const positions = [];
  const colors = [];
  const indices = [];
  const contacts = [];
  const sides = 6 + Math.round(params.quality * 0.06);
  const color = new THREE.Color();
  function vertex(p, tint, shade = 1) {
    color.set(tint).multiplyScalar(shade);
    colors.push(color.r, color.g, color.b);
    return positions.push(p.x, p.y, p.z) / 3 - 1;
  }

  // Ring profiles run from the bottom to the top, including the underside of
  // a mushroom cap and the recessed stem socket on a fruit.
  function lathe(origin, scale, profile, count = sides, rotation = null) {
    const v = new THREE.Vector3();
    const start = positions.length / 3;
    for (const [j, [r, y, tint]] of profile.entries()) {
      for (let k = 0; k < count; k++) {
        const angle = TAU * k / count;
        v.set(Math.cos(angle) * r, y, Math.sin(angle) * r).multiplyScalar(scale);
        if (rotation) v.applyQuaternion(rotation);
        v.add(origin);
        const a = vertex(v, tint);
        if (!j) continue;
        const b = start + j * count + (k + 1) % count;
        if (r || params.species !== 'fantasy') indices.push(a - count, a, b);
        if (profile[j - 1][0] || params.species !== 'fantasy') indices.push(a - count, b, b - count);
      }
    }
  }

  function stem(points, width, tint, taper = 0.8) {
    const direction = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const normal = new THREE.Vector3(1, 0, 0);
    const count = params.quality < 50 ? 4 : 6;
    for (const [j, p] of points.entries()) {
      const t = j / (points.length - 1);
      direction.subVectors(points[Math.min(j + 1, points.length - 1)], points[Math.max(j - 1, 0)]).normalize();
      if (Math.abs(normal.dot(direction)) > 0.99) normal.set(0, 0, 1);
      normal.addScaledVector(direction, -normal.dot(direction)).normalize();
      const start = positions.length / 3;
      for (let k = 0; k < count; k++) {
        offset.copy(normal).applyAxisAngle(direction, TAU * k / count)
          .multiplyScalar(width * THREE.MathUtils.lerp(1, taper, t)).add(p);
        const a = vertex(offset, tint);
        if (!j) continue;
        const b = start + (k + 1) % count;
        indices.push(a - count, b, a, a - count, b - count, b);
      }
    }
  }

  function blade(base, direction, outward, length, tint) {
    const side = new THREE.Vector3().crossVectors(direction, outward).normalize();
    const v = new THREE.Vector3();
    const add = (t, x, z, shade) => vertex(v.copy(base).addScaledVector(direction, length * t)
      .addScaledVector(side, length * x).addScaledVector(outward, length * z), tint, shade);
    const a = add(0, 0, 0, 0.53);
    add(0.26, -0.31, 0.05, 0.8);
    add(0.63, -0.24, 0.06, 1.05);
    add(1, 0, 0, 1.15);
    add(0.63, 0.24, 0.06, 0.95);
    add(0.26, 0.31, 0.05, 0.66);
    const ridge = add(0.43, 0, 0.15, 1.15);
    for (let i = 0; i < 6; i++) indices.push(ridge, a + i, a + (i + 1) % 6);
  }

  function finish(bark, grounded) {
    if (!positions.length) return null;
    let geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (name === 'Crystals') {
      // Split facet normals for GLB viewers that do not support flatShading.
      const facets = geometry.toNonIndexed();
      geometry.dispose();
      geometry = facets;
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.84 });
    if (!grounded) {
      applyBarkBend(geometry, bark.mesh.geometry.boundingBox.max.y);
      applyBarkWind(material, bark.wind);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    if (grounded) mesh.contacts = contacts;
    return mesh;
  }
  return { lathe, stem, blade, contacts, finish };
}

function vines(out, p, { trunk }, rng) {
  const curve = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  const width = Math.min(0.052, p.trunkRadius * 0.092);
  const phase = rng.range(0, TAU);
  for (let i = 0; i < Math.round(p.vines); i++) {
    const stream = rng.fork(i);
    const height = stream.range(0.72, 0.96);
    const turns = stream.range(0.82, 1.46);
    const points = [];
    for (let j = 0; j <= 48; j++) {
      const t = j / 48 * height;
      const angle = phase + i * 2.4 + t * TAU * turns + 0.18 * Math.sin(t * 12 + i);
      const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const u = t * (trunk.radii.length - 1);
      const radius = THREE.MathUtils.lerp(trunk.radii[Math.floor(u)], trunk.radii[Math.ceil(u)], u % 1);
      const point = curve.getPoint(t).addScaledVector(outward, radius + width * 0.62);
      point.y = Math.max(width + 0.004, point.y);
      points.push(point);
      if (j % 3 || j < 6) continue;
      const side = j % 2 ? 1 : -1;
      const direction = new THREE.Vector3(-outward.z * side, stream.range(-1.5, -0.35), outward.x * side)
        .addScaledVector(outward, 0.65).normalize();
      const length = Math.min(point.y * 0.8, width * stream.range(5.5, 9.5));
      out.blade(point, direction, outward, length, stream.pick(['#799938', '#5b842e', '#9fbf4b']));
    }
    out.stem(points, width, '#506631', 0.44);
  }
}

function hangingRoots(out, p, { branches }, rng) {
  const boughs = branches.filter(b => b.depth <= 2 && !b.broken && !b.pillar);
  if (!boughs.length) return;
  const offset = rng.int(0, boughs.length - 1);
  for (let i = 0; i < Math.round(p.hangingRoots); i++) {
    const branch = boughs[(i + offset) % boughs.length];
    const curve = new THREE.CatmullRomCurve3(branch.points, false, 'catmullrom', 0.4);
    const start = curve.getPoint(rng.range(0.42, 0.89));
    const length = start.y * (p.rootDrop === 'short' ? rng.range(0.12, 0.32) : rng.range(0.34, 0.97));
    const width = Math.min(0.074, p.trunkRadius * rng.range(0.055, 0.14), length * 0.055);
    const points = [start];
    const phase = rng.range(0, TAU);
    for (let j = 1; j <= 10; j++) {
      const t = j / 10;
      points.push(start.clone().add(new THREE.Vector3(
        width * 2.5 * Math.sin(phase + t * 9) * t, -length * t, width * Math.cos(phase + t * 14) * t,
      )));
    }
    out.stem(points, width, '#88603a', 0.05);
    const fork = points[6];
    out.stem([fork, fork.clone().add(new THREE.Vector3(width * 2, -length * 0.07, width)),
      fork.clone().add(new THREE.Vector3(width * 3, -length * 0.23, width))], width * 0.4, '#946940', 0.04);
  }
}

function fruits(out, p, foliage, rng) {
  const sites = foliage.anchors.filter(a => !a.hidden && a.normal.y < 0.22)
    .map(anchor => ({ anchor, rank: rng.float() })).sort((a, b) => a.rank - b.rank);
  for (const [i, { anchor }] of sites.slice(0, Math.round(p.fruits)).entries()) {
    const stream = rng.fork(i);
    const radius = p.leafSize * stream.range(0.105, 0.166);
    const center = anchor.position.clone().addScaledVector(anchor.normal, radius * 1.75);
    center.y = Math.max(radius, center.y - radius * 1.64);
    const tint = new THREE.Color().setHSL((p.fruitHue + stream.range(-6, 6)) / 360, 0.86, 0.51, THREE.SRGBColorSpace);
    const shade = tint.clone().multiplyScalar(0.47);
    out.stem([anchor.position, center], radius * 0.074, '#63432a');
    out.lathe(center, radius, [[0, -0.86, shade], [0.62, -0.72, shade], [0.96, -0.18, tint],
      [1, 0.37, tint], [0.7, 0.85, tint.clone().multiplyScalar(1.25)], [0, 0.67, shade]]);
  }
}

function propagules(out, p, { branches }, rng) {
  const sites = branches.filter(b => b.depth <= 2 && !b.broken)
    .sort((a, b) => a.points.at(-1).y - b.points.at(-1).y);
  for (let i = 0; i < Math.round(p.propagules); i++) {
    const branch = sites[i % Math.ceil(sites.length * 0.65)];
    const curve = new THREE.CatmullRomCurve3(branch.points, false, 'catmullrom', 0.4);
    const start = curve.getPoint(rng.range(0.58, 0.94));
    const size = Math.min(start.y * 0.04, p.trunkHeight * 0.017) * rng.range(0.68, 1.09);
    const collar = start.clone().addScaledVector(up, -size * rng.range(6, 10));
    out.stem([start, collar], size * 0.22, '#776238');
    out.lathe(collar, size, [
      [0, -13, '#862d18'], [0.61, -11.2, '#b46029'], [0.74, -8, '#81863c'],
      [0.48, -1.6, '#abc449'], [1, -1.2, '#c99030'], [0.88, -0.3, '#964220'], [0, 0, '#784326'],
    ]);
  }
}

function seedPods(out, p, { tips }, rng) {
  const sites = tips.map(tip => ({ tip, rank: rng.float() })).sort((a, b) => a.rank - b.rank);
  for (let i = 0; i < Math.round(p.seedPods); i++) {
    const { branch } = sites[i % sites.length].tip;
    const curve = new THREE.CatmullRomCurve3(branch.points, false, 'catmullrom', 0.4);
    const start = curve.getPoint(rng.range(0.12, 0.79));
    const radius = Math.min(p.trunkHeight * 0.038, 0.13) * rng.range(0.68, 1.08);
    const center = start.clone();
    center.y -= radius * rng.range(4.1, 7.6);
    out.stem([start, center], radius * 0.095, '#704c2e');
    out.lathe(center, radius, [
      [0, -1.98, '#78502b'], [0.78, -1.35, '#ad6228'], [1, -0.34, '#cf8939'],
      [0.9, 0.88, '#dca653'], [0.34, 1.78, '#b68636'], [0, 1.85, '#705329'],
    ]);
  }
}

function mushrooms(out, p, radius, rng) {
  const phase = rng.range(0.95, 1.86);
  for (let i = 0; i < Math.round(p.mushrooms); i++) {
    const clump = Math.floor(i / 3);
    const angle = phase + clump * 2.4;
    const size = Math.min(0.23, 0.09 + p.trunkRadius * 0.25);
    const r = size * [1, 0.63, 0.48][i % 3] * rng.range(0.82, 1.12);
    const distance = radius + size * (clump * 0.35 + [0, 1.1, 0.72][i % 3]);
    const side = [0, 1.32, -1.38][i % 3] * size;
    const base = new THREE.Vector3(Math.cos(angle) * distance - Math.sin(angle) * side, 0.003,
      Math.sin(angle) * distance + Math.cos(angle) * side);
    const cap = rng.pick(p.mushroomPalette === 'pastel' && p.species === 'fantasy'
      ? ['#77e6ef', '#b593fa', '#ffdd84'] : ['#d44926', '#e67529', '#ba3422']);
    out.contacts.push({ x: base.x, z: base.z, width: r * 4.6, depth: r * 3.9 });
    out.lathe(base, r, [[0.36, 0, '#bf946a'], [0.22, 1.05, '#fff2cf'], [0.31, 1.25, '#e1b38a'],
      [0.96, 1.16, '#ffe6b6'], [1, 1.29, cap], [0.77, 1.79, cap], [0.39, 2.04, cap], [0, 2.09, cap]]);
    for (let j = 0; j < 5; j++) {
      const a = j * TAU / 5 + angle;
      const dot = base.clone().addScaledVector(new THREE.Vector3(Math.cos(a) * 0.55, 1.89, Math.sin(a) * 0.55), r);
      out.lathe(dot, r * rng.range(0.1, 0.17), [[0.9, -0.52, '#fff4cf'], [1, 0.36, '#fff4cf'], [0, 0.84, '#fff4cf']], 6);
    }
  }
}

function litter(out, p, radius, rng) {
  const palette = p.season === 'winter' && p.seasonProgress ? ['#9b673d', '#ad8043', '#73492d']
    : ['#cb7930', '#c39735', '#a64726', '#9a9a37', '#a46029'];
  for (let i = 0; i < Math.round(p.fallenLeaves); i++) {
    const angle = rng.range(0, TAU);
    const distance = radius * rng.range(0.7, 1.06) + rng.range(0, p.crownWidth * 0.26);
    const base = new THREE.Vector3(Math.cos(angle) * distance, 0.006 + rng.range(0, 0.004), Math.sin(angle) * distance);
    const turn = rng.range(0, TAU);
    const length = p.leafSize * rng.range(0.14, 0.32);
    const direction = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
    out.blade(base, direction, up, length, rng.pick(palette));
    out.contacts.push({
      x: base.x + direction.x * length * 0.5, z: base.z + direction.z * length * 0.5,
      width: length * 1.6, depth: length * 1.6,
    });
  }
}

// Work below the tree's soil plane, then raise the assembled model once.
// The root clipping plane and the wind field stay in their original coordinates.
function planter(p, footprint, bark, rng) {
  const out = batch('Planter', p);
  const tray = p.potShape === 'tray';
  const width = Math.max((tray ? 1.14 : 1.35) * p.trunkHeight ** 0.35, (footprint + 0.11) * 1.55);
  const depth = width * p.potDepth / 100;
  const glaze = new THREE.Color().setHSL(p.potHue / 360, tray ? 0.15 : 0.42, 0.33, THREE.SRGBColorSpace);
  const edge = glaze.clone().multiplyScalar(1.65);
  const shadow = glaze.clone().multiplyScalar(0.48);
  const rings = 28 + Math.round(p.quality * 0.36);
  const origin = new THREE.Vector3();
  out.lathe(origin, 1, [
    [0, -depth * 0.91, shadow], [width * 0.75, -depth * 0.91, shadow],
    [width * 0.79, -depth * 0.88, glaze], [width * 0.82, -depth * 0.79, edge],
    [width * 0.83, -depth * 0.76, shadow], [width * 0.94, -depth * 0.14, glaze],
    [width * 0.94, -depth * 0.1, shadow], [width, -depth * 0.06, glaze],
    [width, 0.055, edge], [width * 0.98, 0.075, edge],
    [width * 0.92, 0.075, glaze], [width * 0.9, 0.001, shadow],
    [width * 0.89, 0.002, '#503627'], [width * 0.77, 0.002, '#735038'], [0, 0.002, '#513f2c'],
  ], rings);
  // A few low moss cushions break up the soil without covering the flare.
  for (let i = 0; i < Math.round(24 * p.moss); i++) {
    const angle = i * 2.4 + rng.range(-0.16, 0.16);
    const distance = width * rng.range(0.44, 0.68);
    origin.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
    const size = width * rng.range(0.07, 0.18);
    const tint = rng.pick(['#687732', '#799340', '#79822f']);
    out.lathe(origin, size, [[1, 0, '#453923'], [0.86, 0.16, '#596324'], [0.54, 0.32, tint], [0, 0.39, tint]], 10);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      origin.set(width * 0.51 * x, 0, width * 0.38 * z);
      out.lathe(origin, 1, [
        [0, -depth, shadow], [width * 0.1, -depth, shadow],
        [width * 0.13, -depth * 0.89, glaze], [0, -depth * 0.89, glaze],
      ], 12);
      out.contacts.push({ x: origin.x, z: origin.z * 0.76, width: width * 0.69, depth: width * 0.41 });
    }
  }
  const mesh = out.finish(bark, true);
  if (tray) {
    const { position } = mesh.geometry.attributes;
    // Map the ceramic rings to a soft-cornered rectangular tray.
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const factor = Math.hypot(x, z) / (Math.pow(x ** 12 + z ** 12, 1 / 12) || 1);
      position.setXYZ(i, x * factor, position.getY(i), z * factor);
    }
    mesh.geometry.computeVertexNormals();
  }
  mesh.geometry.scale(1, 1, 0.76);
  mesh.material.roughness = 0.38;
  return mesh;
}

export function createDetails(p, skeleton, foliage, bark, rng) {
  const allowed = controlsForSpecies(group, p.species, p);
  const meshes = [];
  if (p.species === 'fantasy') {
    fantasyDetails((name, build, hue, strength) => {
      const out = batch(name, p);
      build(out);
      const mesh = out.finish(bark, false);
      mesh.material.emissive.setHSL(hue / 360, 0.92, 0.56, THREE.SRGBColorSpace).multiplyScalar(p.glow * strength / 100);
      meshes.push(mesh);
    }, p, skeleton, rng.fork('fantasy'));
  }
  function make(key, name, build, grounded = false) {
    if (!p[key] || !allowed.includes(key)) return;
    const out = batch(name, p);
    build(out, rng.fork(key));
    const mesh = out.finish(bark, grounded);
    if (mesh) meshes.push(mesh);
  }
  const radius = Math.max(skeleton.roots.footprint, p.trunkRadius) + 0.19;
  if (p.planter && allowed.includes('planter')) meshes.push(planter(p, skeleton.roots.footprint, bark, rng.fork('pot')));
  make('vines', 'Vines', (out, stream) => vines(out, p, skeleton, stream));
  make('hangingRoots', 'HangingRoots', (out, stream) => hangingRoots(out, p, skeleton, stream));
  const fruitBuilder = p.species === 'fruit' ? orchardFruit : fruits;
  make('fruits', 'Fruits', (out, stream) => fruitBuilder(out, p, foliage, stream, skeleton));
  if (p.species === 'fruit' && p.fallenFruit) {
    make('fruits', 'FallenFruit', (out, stream) => fallenFruit(out, p, radius, stream.fork('fallen')), true);
  }
  make('seedPods', 'SeedPods', (out, stream) => seedPods(out, p, skeleton, stream));
  make('propagules', 'Propagules', (out, stream) => propagules(out, p, skeleton, stream));
  make('spineDensity', 'Spines', (out, stream) => cactusSpines(out, p, skeleton, stream));
  make('cactusBlooms', 'CactusBlooms', (out, stream) => cactusBlooms(out, p, skeleton, stream));
  make('mushrooms', 'Mushrooms', (out, stream) => mushrooms(out, p, radius, stream), true);
  make('fallenLeaves', 'FallenLeaves', (out, stream) => litter(out, p, radius, stream), true);
  return meshes;
}
