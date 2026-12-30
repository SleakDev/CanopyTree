import * as THREE from 'three';

// Radius and height in units of fruit size, from the blossom end to the stem.
const profiles = {
  apple: [[0, -0.74], [0.39, -0.88], [0.78, -0.62], [1, 0.13], [0.94, 0.61], [0.62, 0.91], [0.32, 0.88], [0, 0.68]],
  pear: [[0, -1.12], [0.58, -1.05], [0.94, -0.69], [1, -0.21], [0.8, 0.29], [0.48, 0.8], [0.34, 1.35], [0, 1.45]],
  orange: [[0, -0.96], [0.49, -0.86], [0.86, -0.52], [1, 0], [0.86, 0.52], [0.49, 0.86], [0, 0.96]],
  lemon: [[0, -1.38], [0.22, -1.29], [0.32, -1.07], [0.78, -0.73], [0.94, 0], [0.82, 0.67], [0.41, 1.02], [0.2, 1.22], [0, 1.23]],
  cherry: [[0, -0.97], [0.57, -0.78], [0.96, -0.24], [1, 0.26], [0.77, 0.75], [0.42, 0.88], [0, 0.73]],
  plum: [[0, -1.23], [0.52, -1.05], [0.89, -0.61], [1, 0.22], [0.82, 0.87], [0.43, 1.12], [0, 1.04]],
};

const up = new THREE.Vector3(0, 1, 0);

// Reserve part of the harvest for the soil. The same
// count and seasonal loss drive both batches, so a bare orchard stays bare.
function harvest(p) {
  const progress = p.seasonProgress / 100;
  const loss = p.season === 'winter' ? progress : p.season === 'dry' ? progress * 0.7 : 0;
  const count = Math.round(p.fruits * (1 - loss));
  const fallen = p.season === 'spring' && progress > 0 ? 0 : Math.min(count, Math.round(p.fallenFruit * (1 - loss)));
  return { attached: count - fallen, fallen };
}

export function fallenFruit(out, p, reach, rng) {
  const { fallen } = harvest(p);
  const profile = profiles[p.fruitShape];
  const base = -Math.min(...profile.map(row => row[1]));
  const color = new THREE.Color('#95bd3a').lerp(
    new THREE.Color().setHSL(p.fruitHue / 360, 0.9, 0.48, THREE.SRGBColorSpace), p.ripeness / 100);
  const size = p.fruitSize / 100 * Math.min(1, 0.42 + p.age * 0.0116);
  for (let i = 0; i < fallen; i++) {
    const ring = Math.max(reach + size, fallen * size * 0.4);
    const angle = fallen > 3 ? -0.85 + i * Math.PI * 2 / fallen : [-0.85, 0.64, 0.64 + 2.4 * size / ring][i];
    const origin = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(ring);
    const radius = size * rng.range(0.84, 1);
    origin.y = base * radius + 0.003;
    out.lathe(origin, radius, profile.map(([r, y]) => [r, y, color.clone().multiplyScalar(0.83 + 0.33 * y)]));
    const socket = origin.clone().addScaledVector(up, radius * profile.at(-1)[1]);
    out.stem([socket, socket.clone().addScaledVector(up, radius * 0.66)], radius * 0.076, '#674228');
    out.contacts.push({ x: origin.x, z: origin.z, width: radius * 3, depth: radius * 2.6 });
  }
}

export function orchardFruit(out, p, foliage, rng, skeleton) {
  const profile = profiles[p.fruitShape];
  const radius = p.fruitSize / 100 * Math.min(1, 0.42 + p.age * 0.0116);
  const cluster = Math.round(p.fruitCluster);
  const spread = cluster === 1 ? 0 : radius * 1.06 / Math.sin(Math.PI / cluster);
  const progress = p.seasonProgress / 100;
  const spring = p.season === 'spring' ? progress : 0;
  const { attached: count } = harvest(p);
  if (!count) return;
  const ripe = (p.ripeness / 100) * (1 - spring);
  const nestled = p.fruitPlacement === 'nestled';
  const sites = foliage.anchors.filter(a => !a.hidden && (!nestled || a.kind !== 'tip') && a.normal.y < (nestled ? 0.94 : 0.42))
    .map(a => ({ position: a.position, normal: a.normal, rank: rng.float() + 0.28 * Math.abs(a.normal.y + (nestled ? -0.24 : 0.18)) }))
    .sort((a, b) => a.rank - b.rank);
  const wood = skeleton.branches.filter(b => !b.broken).flatMap(b => b.points.slice(1));

  // A stable order lets count reveal more fruit without moving earlier bunches.
  // Reserve room for a complete bunch even when the last one is partial.
  const occupied = [];
  let placed = 0;
  for (const { position, normal } of sites) {
    if (placed >= count) break;
    const joint = position.clone().addScaledVector(normal, p.leafSize * (nestled ? 0.32 : 0.52));
    joint.y += radius * (nestled ? 0.56 : -0.38);
    if (occupied.some(v => v.distanceToSquared(joint) < (2.12 * (radius + spread)) ** 2)) continue;
    const stream = rng.fork(`bunch-${placed}`);
    const phase = stream.range(0, Math.PI * 2);
    const drop = radius * (profile.at(-1)[1] + p.stemLength / 100 + (nestled ? 0 : 0.36));
    if (joint.y < drop + radius * 2.4) continue;
    occupied.push(joint);
    // Connect to actual branch points so sparse and dry crowns retain
    // their fruiting spurs even when the supporting leaf rosette is shed.
    const nearest = wood.reduce((a, b) => position.distanceToSquared(a) < position.distanceToSquared(b) ? a : b);
    const elbow = nearest.clone().lerp(position, 0.58).addScaledVector(up, radius * 0.65);
    out.stem([nearest, elbow, position, joint], radius * 0.16, '#694727', 0.48);
    for (let i = 0; i < cluster && placed < count; i++, placed++) {
      const angle = phase + i * Math.PI * 2 / cluster;
      const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const center = joint.clone().addScaledVector(radial, spread);
      center.y -= drop + radius * stream.range(0, nestled ? 0.26 : 0.9);
      const size = radius * stream.range(0.86, 1.03) * (1 - spring * 0.52);
      const socket = center.clone().addScaledVector(up, size * profile.at(-1)[1]);
      out.stem([joint, socket.clone().lerp(joint, 0.32).addScaledVector(up, size * 0.15), socket],
        radius * 0.066, '#674228');
      const hue = (p.fruitHue + stream.range(-5, 5)) / 360;
      const tint = new THREE.Color().setHSL(hue, 0.91, stream.range(0.43, 0.54), THREE.SRGBColorSpace);
      const color = new THREE.Color('#95bd3a').lerp(tint, ripe);
      out.lathe(center, size, profile.map(([r, y]) => [
        r, y, color.clone().multiplyScalar(0.83 + 0.33 * y),
      ]));
      if (!i) {
        const direction = radial.clone().addScaledVector(up, 0.52).normalize();
        out.blade(socket, direction, up, size * 1.75, '#669d32');
      }
    }
  }
}
