import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../rng.js';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** A triangular serration wave: 1 at a lobe tip, 0 in the notch. */
function toothWave(value) {
  const wrapped = value - Math.floor(value);
  return 1 - Math.abs(wrapped * 2 - 1);
}

/**
 * One broad palm frond as a continuous, folded blade. The outline is cut into
 * deep, sharp teeth while the blade stays connected along the rachis, which is
 * what makes a stylized palm leaf read as a leaf instead of separate spikes.
 * The centre is raised into a pale rachis and the teeth droop below it.
 */
function buildFrondGeometry({
  params,
  rng,
  azimuth,
  origin,
  length,
  width,
  layer = 'low',
}) {
  const rows = 32;
  const columns = 9;
  const columnU = [-1, -0.6, -0.25, -0.07, 0, 0.07, 0.25, 0.6, 1];
  const positions = [];
  const colors = [];
  const bends = [];

  const outward = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
  const side = new THREE.Vector3(-Math.sin(azimuth), 0, Math.cos(azimuth));
  const heading = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const rolledSide = new THREE.Vector3();

  const top = layer === 'top';
  const mid = layer === 'mid';
  const pitchStart = top ? rng.range(1.35, 1.5) : mid ? rng.range(1, 1.12) : rng.range(0.62, 0.8);
  const pitchEnd = top ? rng.range(-0.18, 0.04) : mid ? rng.range(-0.82, -0.6) : -1.35 - params.leafDroop * 0.2;
  const twist = rng.range(-0.14, 0.14);
  const lobeCount = rng.int(8, 10);
  const lobePhaseL = rng.range(0, 1);
  const lobePhaseR = lobePhaseL + rng.range(0.2, 0.5);
  const hueBase = params.leafHue < 0 ? 78 + params.leafHue * 80 : 78 + params.leafHue * 72;
  const hue = hueBase + rng.range(-4, 4) + (top ? 6 : mid ? 2 : -4);
  const saturation = clamp(params.leafSaturation * rng.range(0.92, 1.06), 0.34, 1.05);
  const bladeColour = new THREE.Color();
  const ribColour = new THREE.Color();
  const petioleColour = new THREE.Color();

  ribColour.setHSL(
    (((hue - 10) % 360) + 360) % 360 / 360,
    clamp(saturation * 0.65, 0.22, 0.7),
    clamp(0.4 + (top ? 0.05 : 0), 0.3, 0.52),
    THREE.SRGBColorSpace,
  );
  petioleColour.setHSL(
    (((hue - 22) % 360) + 360) % 360 / 360,
    clamp(saturation * 0.5, 0.2, 0.55),
    0.29,
    THREE.SRGBColorSpace,
  );

  const spine = [];
  const point = origin.clone();
  for (let i = 0; i <= rows; i++) {
    spine.push(point.clone());
    if (i === rows) break;
    const t = (i + 1) / rows;
    const pitch = lerp(pitchStart, pitchEnd, Math.pow(t, 1.1));
    const step = length / rows;
    point.addScaledVector(outward, Math.cos(pitch) * step);
    point.y += Math.sin(pitch) * step;
  }

  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const centre = spine[i];
    if (i < rows) {
      heading.copy(spine[i + 1]).sub(centre).normalize();
    } else {
      heading.copy(spine[i]).sub(spine[i - 1]).normalize();
    }
    normal.crossVectors(side, heading).normalize();
    const rollAngle = twist * t;
    rolledSide.copy(side).applyAxisAngle(heading, rollAngle);

    const body = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.88)), 0.45);
    // A bare petiole before the leaflets open: the narrow stalk keeps the crown
    // base open so the coconut bunch is not curtained off by a front frond.
    // The upright top fronds open almost at once so their broad blades close
    // the crown apex instead of leaving a spiky gap over the bud.
    const petiole = smoothstep(top ? 0.02 : 0.06, top ? 0.13 : 0.22, t);
    const profile = ((top ? 0.34 : 0.05) + (top ? 0.66 : 0.95) * petiole)
      * body
      * smoothstep(0.015, 0.05, t)
      * (1 - smoothstep(0.88, 1, t));
    const waveL = toothWave(t * lobeCount + lobePhaseL);
    const waveR = toothWave(t * lobeCount + lobePhaseR);
    const edgeL = 0.28 + 0.72 * waveL;
    const edgeR = 0.28 + 0.72 * waveR;
    const halfWidth = width * 0.5 * profile;

    for (let j = 0; j < columns; j++) {
      const u = columnU[j];
      const edge = Math.abs(u);
      const rib = j >= 3 && j <= 5;
      const wave = u < 0 ? waveL : waveR;
      const serration = u < 0 ? edgeL : edgeR;
      // Only the outermost column is cut inward; the inner columns keep the
      // blade connected, so the notch is a wedge, not a hole.
      const x = u * halfWidth * (edge < 0.99 ? 1 : lerp(1, serration, smoothstep(0.05, 0.18, t)));
      // A strong V-fold with a raised rachis, while the tooth tips droop below
      // the notches to read as layered leaflets.
      const fold = ((1 - edge) * width * 0.22
        - edge * width * (0.05 + 0.14 * wave)
        + (rib ? width * 0.04 : 0)) * petiole;
      positions.push(
        centre.x + rolledSide.x * x + normal.x * fold,
        centre.y + rolledSide.y * x + normal.y * fold,
        centre.z + rolledSide.z * x + normal.z * fold,
      );

      if (rib) {
        bladeColour.copy(ribColour);
      } else {
        const tip = smoothstep(0.7, 1, t);
        const lightness = clamp(
          0.35 + (top ? 0.07 : mid ? 0.025 : -0.02) + t * 0.045 - edge * 0.045 + tip * 0.045,
          0.2,
          0.56,
        );
        bladeColour.setHSL(
          ((((hue + (edge > 0.85 ? -4 : 0) - tip * 12) % 360) + 360) % 360) / 360,
          clamp(saturation * (0.84 + edge * 0.08) + tip * 0.05, 0.3, 1.1),
          lightness,
          THREE.SRGBColorSpace,
        );
      }
      bladeColour.lerp(petioleColour, 1 - smoothstep(top ? 0.05 : 0.14, top ? 0.16 : 0.28, t));
      colors.push(bladeColour.r, bladeColour.g, bladeColour.b);
      bends.push(smoothstep(0.04, 1, t) * (top ? 0.86 : mid ? 0.94 : 1));
    }
  }

  const indices = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns - 1; j++) {
      const a = i * columns + j;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const source = new THREE.BufferGeometry();
  source.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  source.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  source.setAttribute('bend', new THREE.Float32BufferAttribute(bends, 1));
  source.setIndex(indices);
  // Smooth normals on the blade; the low-poly outline stays, but the surface
  // shades like the reference instead of showing every triangle.
  source.computeVertexNormals();
  const geometry = source.toNonIndexed();
  source.dispose();
  return geometry;
}

/** A faceted coconut with a small dark calyx and the same vertex attributes as the fronds. */
function createCoconutGeometry(origin, azimuth, radius, scale, rng, yOffset = 0) {
  const scaleY = scale * rng.range(1.02, 1.16);
  const hue = 0.07 + rng.range(-0.008, 0.008);
  const saturation = rng.range(0.5, 0.64);
  const parts = [];
  const colour = new THREE.Color();

  const sphere = new THREE.IcosahedronGeometry(1, 1);
  sphere.deleteAttribute('uv');
  sphere.scale(scale * rng.range(0.9, 1.1), scaleY, scale * rng.range(0.9, 1.1));
  const spherePosition = sphere.getAttribute('position');
  const sphereColors = new Float32Array(spherePosition.count * 3);
  const sphereBends = new Float32Array(spherePosition.count);
  const baseLightness = 0.36 + rng.range(-0.02, 0.02);
  for (let i = 0; i < spherePosition.count; i++) {
    const localY = spherePosition.getY(i) / scaleY;
    const lightness = clamp(baseLightness + localY * 0.09, 0.28, 0.5);
    colour.setHSL(hue, saturation, lightness, THREE.SRGBColorSpace);
    sphereColors[i * 3] = colour.r;
    sphereColors[i * 3 + 1] = colour.g;
    sphereColors[i * 3 + 2] = colour.b;
    sphereBends[i] = 0.92;
  }
  sphere.setAttribute('color', new THREE.BufferAttribute(sphereColors, 3));
  sphere.setAttribute('bend', new THREE.BufferAttribute(sphereBends, 1));
  parts.push(sphere);

  // Small dark crown where the coconut meets the cluster.
  const calyxSource = new THREE.ConeGeometry(1, 1, 6);
  const calyx = calyxSource.toNonIndexed();
  calyxSource.dispose();
  calyx.deleteAttribute('uv');
  calyx.scale(scale * 0.32, scale * 0.24, scale * 0.32);
  calyx.translate(0, scaleY * 0.86 + scale * 0.06, 0);
  const calyxPosition = calyx.getAttribute('position');
  const calyxColors = new Float32Array(calyxPosition.count * 3);
  const calyxBends = new Float32Array(calyxPosition.count);
  colour.setHSL(hue + 0.005, saturation * 0.75, 0.18, THREE.SRGBColorSpace);
  for (let i = 0; i < calyxPosition.count; i++) {
    calyxColors[i * 3] = colour.r;
    calyxColors[i * 3 + 1] = colour.g;
    calyxColors[i * 3 + 2] = colour.b;
    calyxBends[i] = 0.92;
  }
  calyx.setAttribute('color', new THREE.BufferAttribute(calyxColors, 3));
  calyx.setAttribute('bend', new THREE.BufferAttribute(calyxBends, 1));
  calyx.computeVertexNormals();
  parts.push(calyx);

  const geometry = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  const x = origin.x + Math.cos(azimuth) * radius;
  const z = origin.z + Math.sin(azimuth) * radius;
  const y = origin.y + yOffset + rng.range(-0.03, 0.03);
  geometry.translate(x, y, z);
  return geometry;
}

/** One folded spear leaf for the young crown bud. */
function createSpearBlade(origin, azimuth, tilt, length, width) {
  const rows = 7;
  const outward = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
  const side = new THREE.Vector3(-Math.sin(azimuth), 0, Math.cos(azimuth));
  const positions = [];
  const colors = [];
  const bends = [];
  const indices = [];
  const colour = new THREE.Color();
  const point = new THREE.Vector3();

  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    point.copy(origin);
    point.addScaledVector(outward, 0.07);
    point.addScaledVector(outward, length * (0.1 * t + 0.55 * t * t) * Math.sin(tilt) * 2);
    point.y += length * t * (1 - 0.22 * t);
    const half = width * 0.5 * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.55));
    for (let j = 0; j < 3; j++) {
      const u = j - 1;
      const fold = (1 - Math.abs(u)) * 0.035 - Math.abs(u) * 0.01;
      positions.push(point.x + side.x * u * half, point.y + fold, point.z + side.z * u * half);
      const lightness = (j === 1 ? 0.25 : 0.18) + t * 0.07;
      colour.setHSL(0.28, 0.56, lightness, THREE.SRGBColorSpace);
      colors.push(colour.r, colour.g, colour.b);
      bends.push(0.9);
    }
    if (i < rows) {
      const a = i * 3;
      const b = a + 3;
      indices.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('bend', new THREE.Float32BufferAttribute(bends, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  return flat;
}

/**
 * A leafy crown centre: overlapping young spear leaves close over the trunk
 * top, so the crown grows out of foliage rather than a plate or a bare stump.
 */
function createCrownBud(origin) {
  const parts = [];
  const spears = [
    { azimuth: 0.2, tilt: 0.42, length: 0.5, width: 0.32 },
    { azimuth: 1.1, tilt: 0.5, length: 0.42, width: 0.28 },
    { azimuth: 2.0, tilt: 0.38, length: 0.54, width: 0.34 },
    { azimuth: 2.9, tilt: 0.52, length: 0.4, width: 0.27 },
    { azimuth: 3.8, tilt: 0.44, length: 0.48, width: 0.31 },
    { azimuth: 4.7, tilt: 0.55, length: 0.38, width: 0.26 },
    { azimuth: 5.6, tilt: 0.4, length: 0.52, width: 0.33 },
  ];
  for (const spear of spears) {
    parts.push(createSpearBlade(origin, spear.azimuth, spear.tilt, spear.length, spear.width));
  }

  const geometry = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return geometry;
}

function applyPalmWind(material, wind, cacheKey) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.uniforms.uGust = wind.uGust;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float bend;
        uniform float uTime;
        uniform float uWind;
        uniform float uGust;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float frondPhase = position.x * 0.52 + position.z * 0.61;
        float frondSway = sin(uTime * 1.25 + frondPhase) * 0.075 + sin(uTime * 2.2 + frondPhase * 1.6) * 0.035;
        frondSway *= uWind;
        frondSway += sin(uTime * 5.4 + frondPhase) * uGust * 0.09;
        transformed.x += frondSway * bend;
        transformed.z += cos(uTime * 1.1 + frondPhase * 1.2) * uWind * 0.045 * bend;`,
      );
  };
  material.customProgramCacheKey = () => cacheKey;
}

function createFrondMaterial(wind) {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    emissive: new THREE.Color('#23451a'),
    emissiveIntensity: 0.35,
  });
  applyPalmWind(material, wind, 'palm-frond-wind-v5');
  return material;
}

/** Coconuts get their own brown material so they do not inherit the leaf glow. */
function createCoconutMaterial(wind) {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.FrontSide,
    emissive: new THREE.Color('#3a2412'),
    emissiveIntensity: 0.26,
  });
  applyPalmWind(material, wind, 'palm-coconut-wind-v1');
  return material;
}

/**
 * A palm crown: one merged low-poly mesh of broad serrated fronds with smooth
 * blade normals, a leafy crown centre, and a compact bunch of faceted coconuts.
 * Returns the same foliage shape the studio consumes, but with no instanced leaf
 * cards, no texture map, and no inner canopy core.
 */
export function createPalmFronds({ params, skeleton, seed }) {
  const rng = new Rng(`${seed}:fronds`);
  const top = skeleton.trunk.fork;
  const origin = top.clone();
  origin.y -= 0.02;

  // Leaf density stays meaningful for palms by nudging the frond count. The
  // reference crown is a dense fountain, so palms carry more fronds than their
  // leaf-mass dial suggests; the presets land at 13 full rings.
  const density = clamp(params.leafDensity, 0.6, 1.6);
  const baseCount = Math.round(6 + params.puffs * 0.6);
  const count = clamp(baseCount + Math.round((density - 1) * 3), 8, 14);
  const length = params.crownWidth * 0.48;
  const width = params.leafSize * 1.3;
  // Start the ring gaps at the default view. The three staggered rings then
  // frame the trunk top and coconut bunch symmetrically from front, side and back.
  const fan = rng.range(-0.1, 0.1);
  const crownLift = 0.12;
  const frondParts = [];
  const coconutParts = [];

  const topCount = clamp(Math.round(count * 0.28), 3, 4);
  const midCount = clamp(Math.round(count * 0.36), 3, 5);
  const lowCount = Math.max(2, count - topCount - midCount);
  const rings = [
    { layer: 'top', count: topCount, offset: 0, radiusMin: 0.04, radiusMax: 0.1 },
    { layer: 'mid', count: midCount, offset: Math.PI / midCount, radiusMin: 0.14, radiusMax: 0.22 },
    { layer: 'low', count: lowCount, offset: Math.PI / lowCount + 0.18, radiusMin: 0.24, radiusMax: 0.32 },
  ];

  // Each layer is a complete, staggered ring. Keeping every ring full means the
  // crown reads the same from any azimuth instead of favouring one hero angle.
  let builtCount = 0;
  for (const ring of rings) {
    const layer = ring.layer;
    for (let k = 0; k < ring.count; k++) {
      const azimuth = fan + ring.offset + (k / ring.count) * TAU + rng.range(-0.1, 0.1);
      const scale = layer === 'top' ? rng.range(0.8, 0.95) : layer === 'mid' ? rng.range(0.9, 1) : rng.range(0.94, 1.04);
      const frondOrigin = origin.clone();
      frondOrigin.y += (layer === 'top' ? rng.range(0.15, 0.22) : layer === 'mid' ? rng.range(0.02, 0.08) : rng.range(-0.04, 0.02)) + crownLift;
      const originRadius = rng.range(ring.radiusMin, ring.radiusMax);
      frondOrigin.x += Math.cos(azimuth) * originRadius;
      frondOrigin.z += Math.sin(azimuth) * originRadius;
      frondParts.push(
        buildFrondGeometry({
          params,
          rng,
          azimuth,
          origin: frondOrigin,
          length: length * scale,
          width: width * (layer === 'top' ? 0.75 : layer === 'mid' ? 0.95 : rng.range(0.98, 1.08)),
          layer,
        }),
      );
      builtCount++;
    }
  }

  const crownBudOrigin = origin.clone();
  crownBudOrigin.y += crownLift;
  frondParts.push(createCrownBud(crownBudOrigin));

  // A prominent bunch at the crown front, like the reference: five large nuts
  // in a shallow arc plus one tucked underneath, hanging just below the leaves.
  const front = Math.PI / 2;
  const coconutOrigin = origin.clone();
  coconutOrigin.z += 0.06;
  const coconuts = [
    { daz: -0.6, radius: 0.34, y: -0.26, scale: 0.23 },
    { daz: -0.18, radius: 0.38, y: -0.34, scale: 0.26 },
    { daz: 0.22, radius: 0.37, y: -0.3, scale: 0.25 },
    { daz: 0.65, radius: 0.33, y: -0.24, scale: 0.22 },
    { daz: 0.0, radius: 0.3, y: -0.5, scale: 0.24 },
  ];
  for (const nut of coconuts) {
    coconutParts.push(
      createCoconutGeometry(
        coconutOrigin,
        front + nut.daz,
        nut.radius,
        nut.scale,
        rng,
        nut.y,
      ),
    );
  }

  const geometry = mergeGeometries(frondParts, false);
  for (const part of frondParts) part.dispose();
  const coconutGeometry = mergeGeometries(coconutParts, false);
  for (const part of coconutParts) part.dispose();
  // Keep the per-part normals: smooth blades, faceted spear leaves and coconuts.
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  coconutGeometry.computeBoundingSphere();
  coconutGeometry.computeBoundingBox();

  const wind = {
    uTime: { value: 0 },
    uWind: { value: params.wind },
    uGust: { value: 0 },
  };
  const material = createFrondMaterial(wind);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'palm-fronds';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;

  const coconutMaterial = createCoconutMaterial(wind);
  const coconutMesh = new THREE.Mesh(coconutGeometry, coconutMaterial);
  coconutMesh.name = 'palm-coconuts';
  coconutMesh.castShadow = false;
  coconutMesh.receiveShadow = false;
  coconutMesh.frustumCulled = false;

  const frondVertices = geometry.getAttribute('position').count;
  const frondTriangles = geometry.index ? geometry.index.count / 3 : frondVertices / 3;
  const coconutVertices = coconutGeometry.getAttribute('position').count;
  const coconutTriangles = coconutGeometry.index ? coconutGeometry.index.count / 3 : coconutVertices / 3;

  return {
    mesh,
    geometry,
    material,
    texture: null,
    coconuts: {
      mesh: coconutMesh,
      geometry: coconutGeometry,
      material: coconutMaterial,
      vertices: coconutVertices,
      triangles: coconutTriangles,
    },
    wind,
    vertices: frondVertices + coconutVertices,
    triangles: frondTriangles + coconutTriangles,
    count: builtCount,
  };
}
