import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../rng.js';
import { applyBarkBend, applyBarkWind } from './bark.js';

const TAU = Math.PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

function buildFrond(params, trunk, rng, azimuth, length, layer, hueOffset) {
  const positions = [];
  const colors = [];
  const flex = [];
  const indices = [];
  const color = new THREE.Color();
  const upper = layer === 'upper';
  const bud = layer === 'bud';
  const origin = trunk.fork.clone();
  origin.y -= upper || bud ? 0.025 : Math.min(0.14, trunk.topRadius * 0.65);
  const forward = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
  const lateral = new THREE.Vector3(-forward.z, 0, forward.x);
  const breadth = params.leafSize * (bud ? 0.24 : upper ? 0.42 : 0.435) * rng.range(0.9, 1.08);
  const width = Math.min(breadth, length * 0.36);
  const baseWidth = Math.min(width * 0.16, trunk.topRadius * 0.48);
  const lift = params.crownHeight * (upper ? 0.30 : 0.155) * rng.range(0.85, 1.16);
  const fall = (upper ? params.leafDroop * 0.18 - 0.206 : 0.215 + params.leafDroop * 0.36)
    * params.crownHeight * rng.range(0.86, 1.14);
  const drop = Math.min(fall, trunk.fork.y * 0.64);
  const sweep = rng.range(-0.19, 0.19) * length;
  const roll = rng.range(-0.32, 0.32);
  // Older skirt fronds turn first; leave the central spear green.
  const dry = params.season === 'dry' ? params.seasonProgress / 100 : 0;
  const hue = (bud ? 77 : upper ? 81 : 92) + params.leafHue * 66 + rng.range(-4, 4)
    - dry * (bud ? 0 : upper ? 12 : 56) + hueOffset;
  const tipShift = -params.leafGradient * 0.47;
  const saturation = clamp(params.leafSaturation * 0.82, 0, 1);
  const notchDepth = lerp(0.16, 0.56, params.scallop);
  const stagger = rng.range(-0.025, 0.025);
  const shoulder = bud ? 0.5 : upper ? 0.30 : 0.36;

  const sample = (t, point) => {
    const reach = length * (1 - Math.pow(1 - t, upper || bud ? 1.12 : 1.68));
    const rise = bud
      ? params.crownHeight * 0.29 * t
      : lift * Math.sin(Math.PI * t) - drop * Math.pow(t, upper ? 1.4 : 2.3);
    point.copy(origin).addScaledVector(forward, reach).addScaledVector(lateral, sweep * t * t);
    point.y += rise;
  };

  // Three swept V cuts leave broad panels and an uninterrupted spear point.
  const rows = [{ t: 0 }];
  if (params.quality >= 35) rows.push({ t: 0.13 });
  if (params.quality >= 75) rows.push({ t: 0.24 });
  if (bud) rows.push({ t: 0.42 }, { t: 0.65 });
  else {
    for (const t of [0.41, 0.615, 0.785]) {
      rows.push({ t }, { t: t + 0.024, cut: true }, { t: t + 0.055 });
    }
  }
  if (params.quality >= 85) rows.push({ t: 0.88 });
  if (params.quality >= 15) rows.push({ t: 0.94 });

  // Cross-section starts at the left edge and runs over the bright face,
  // around the right bevel, and under the blade back to the left edge.
  // Drop the bevels first, keeping both faces, the central fold and every notch.
  const section = params.quality < 50 ? [[-1, 0], [0, 1], [1, 0], [0, -1]] : [
    [-1, 0], [-0.86, 1], [0, 1], [0.86, 1],
    [1, 0], [0.86, -1], [0, -1], [-0.86, -1],
  ];
  const stride = section.length;
  const center = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  for (const [row, { t, cut }] of rows.entries()) {
    sample(t, center);
    sample(Math.min(1, t + 0.002), tangent);
    tangent.sub(center).normalize();
    side.crossVectors(tangent, THREE.Object3D.DEFAULT_UP).normalize();
    side.applyAxisAngle(tangent, roll * smoothstep(t, 0.08, 0.77));
    normal.crossVectors(side, tangent);

    const profile = smoothstep(t, 0.025, shoulder) * (1 - 0.16 * smoothstep(t, 0.43, 0.76))
      * Math.min(1, (1 - t) / 0.175);
    const half = baseWidth * (1 - t) + width * profile;
    const thickness = baseWidth * 0.22 * (1 - t) + width * profile * 0.088;
    const fold = 0.09 + params.leafFold * 0.28 + params.leafCurl * t * 0.16;
    for (const [across, face] of section) {
      const edge = Math.abs(across);
      const dent = cut ? 1 - notchDepth * (across < 0 ? 0.92 : 1.08) : 1;
      const edgeWidth = half * dent;
      // Shift the outline along the rachis without shifting the shared ridge.
      const rake = profile * (across * (stagger + 0.036 * Math.sin(11 * t)) - (cut ? edge * 0.016 : 0));
      vertex.copy(center)
        .addScaledVector(tangent, rake * length)
        .addScaledVector(side, across * edgeWidth)
        .addScaledVector(normal, thickness * face - (edgeWidth * fold) * edge);
      positions.push(vertex.x, vertex.y, vertex.z);
      const light = (upper || bud ? 0.41 : 0.365) + 0.045 * Math.sin(Math.PI * t) - 0.08 * t * t
        + across * params.leafContrast * 0.065;
      const shade = face < 0 ? light - 0.115 : face === 0 ? light - 0.064 : light;
      color.setHSL((hue + (face < 0 ? 9 : 0) + tipShift * t * t) / 360, saturation, shade, THREE.SRGBColorSpace);
      colors.push(color.r, color.g, color.b);
      flex.push(t * t);
    }
    if (row === 0) continue;
    for (let col = 0; col < stride; col++) {
      const a = (row - 1) * stride + col;
      const b = (row - 1) * stride + (col + 1) % stride;
      indices.push(a, b, a + stride, b, b + stride, a + stride);
    }
  }

  const panelVertexCount = indices.length;
  const tip = positions.length / 3;
  sample(1, center);
  positions.push(center.x, center.y, center.z, origin.x, origin.y, origin.z);
  color.setHSL(hue / 360, saturation, 0.43, THREE.SRGBColorSpace);
  const baseColor = color.clone();
  color.setHSL((hue + tipShift) / 360, saturation, upper || bud ? 0.33 : 0.28, THREE.SRGBColorSpace);
  colors.push(color.r, color.g, color.b, baseColor.r, baseColor.g, baseColor.b);
  flex.push(1, 0);
  const last = tip - stride;
  for (let col = 0; col < stride; col++) {
    const next = (col + 1) % stride;
    indices.push(last + col, last + next, tip, next, col, tip + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('frondFlex', new THREE.Float32BufferAttribute(flex, 1));
  geometry.setIndex(indices);
  // Shade each longitudinal panel together so its diagonal doesn't compete
  // with the outline, raised spine, or stepped bevel.
  const faceted = geometry.toNonIndexed();
  geometry.dispose();
  faceted.computeVertexNormals();
  const normals = faceted.getAttribute('normal');
  for (let start = 0; start < panelVertexCount; start += 6) {
    normal.fromBufferAttribute(normals, start)
      .add(vertex.fromBufferAttribute(normals, start + 3)).normalize();
    for (let i = start; i < start + 6; i++) normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return faceted;
}

function buildCoconuts(trunk, rng) {
  const parts = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const color = new THREE.Color();
  const phase = rng.range(0, TAU);
  for (let i = 0; i < 5; i++) {
    const azimuth = phase + TAU * i / 5 + rng.range(-0.12, 0.12);
    const x = Math.cos(azimuth);
    const z = Math.sin(azimuth);
    const size = clamp(trunk.topRadius * 0.62 + 0.077, 0.11, 0.29) * rng.range(0.86, 1.12);
    const reach = trunk.topRadius * 0.8 + size * 0.53;
    const nut = new THREE.IcosahedronGeometry(1, 1);
    nut.deleteAttribute('uv');
    const position = nut.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const tone = rng.range(0.3, 0.36);
    for (let v = 0; v < position.count; v++) {
      const y = position.getY(v);
      color.setHSL(0.084, 0.56, tone + y * 0.058, THREE.SRGBColorSpace);
      color.toArray(colors, v * 3);
    }
    nut.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    nut.scale(size, size * 1.25, size * 0.96);
    rotation.setFromUnitVectors(up, tilt.set(-x * 0.47, 1, -z * 0.47).normalize());
    nut.applyQuaternion(rotation);
    nut.translate(trunk.fork.x + x * reach, trunk.fork.y - size * (1.25 + 0.55 * (i % 2)), trunk.fork.z + z * reach);
    nut.computeVertexNormals();
    parts.push(nut);
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

export function createPalmFoliage(params, skeleton, seed, bark) {
  const rng = new Rng(`${seed}:palm-foliage`);
  const sizes = rng.fork('frond-size');
  const colors = rng.fork('frond-color');
  const { trunk, crown } = skeleton;
  const count = Math.round(params.frondCount);
  const upperCount = Math.round((count - 1) / 2);
  const lowerCount = count - 1 - upperCount;
  const phase = rng.range(0, TAU) + 0.42;
  const parts = [];
  for (const layer of [
    { name: 'upper', count: upperCount, offset: -0.24 },
    { name: 'lower', count: lowerCount, offset: 0.24 },
  ]) {
    for (let i = 0; i < layer.count; i++) {
      const around = TAU * i / layer.count;
      // Vary the gaps in the lower skirt so the wide front panels and the
      // edge-on side arches read as separate fronds when they overlap.
      const fan = layer.name === 'lower' ? (params.frondSpacing === 'even' ? 0.14 : 0.60) * Math.sin(around + 1.10) : 0;
      const azimuth = phase + layer.offset + around + fan + rng.range(-0.13, 0.13);
      const skew = 1 + Math.cos(azimuth) * params.crownSkew * 0.24;
      const length = crown.halfW * skew * rng.range(0.84, 1.08);
      const scale = 1 + sizes.range(-0.32, 0.32) * params.sizeVariation / 100;
      const tint = colors.range(-params.clusterColor, params.clusterColor);
      parts.push(buildFrond(params, trunk, rng, azimuth, length * scale, layer.name, tint));
    }
  }
  parts.push(buildFrond(params, trunk, rng, phase + 1, crown.halfW * 0.18, 'bud', 0));
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const height = bark.mesh.geometry.boundingBox.max.y;
  applyBarkBend(geometry, height);

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.78,
    emissive: '#244615',
    emissiveIntensity: 0.2,
  });
  applyBarkWind(material, bark.wind, true);
  const fronds = new THREE.Mesh(geometry, material);
  fronds.name = 'palm-fronds';

  const mesh = new THREE.Group();
  mesh.name = 'leaves';
  mesh.add(fronds);
  let coconuts = null;
  let vertices = geometry.attributes.position.count;
  let triangles = vertices / 3;
  if (params.palmCoconuts) {
    const nuts = buildCoconuts(trunk, rng.fork('coconuts'));
    applyBarkBend(nuts, height);
    const husk = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    applyBarkWind(husk, bark.wind);
    coconuts = new THREE.Mesh(nuts, husk);
    coconuts.name = 'palm-coconuts';
    mesh.add(coconuts);
    vertices += nuts.attributes.position.count;
    triangles += nuts.attributes.position.count / 3;
  }

  return {
    mesh,
    meshes: [],
    core: null,
    fronds,
    coconuts,
    material,
    texture: null,
    vertices,
    triangles,
    uniforms: [],
    leafCount: count,
    rosetteCount: 0,
    foliageLabel: 'fronds',
  };
}
