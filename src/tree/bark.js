import * as THREE from 'three';
import { weatherWood } from './deadwood.js';
import { caneGeometry } from './bamboo.js';
import { cactusGeometry } from './cactus.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { Rng } from '../rng.js';
import { createNoise } from '../noise.js';

const TAU = Math.PI * 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(min, max, value) {
  const t = clamp((value - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
}

function interpolateRadius(radii, t) {
  const scaled = t * (radii.length - 1);
  const index = Math.min(radii.length - 2, Math.floor(scaled));
  const local = scaled - index;
  return THREE.MathUtils.lerp(radii[index], radii[index + 1], local);
}

/**
 * Cut the bark at the contact plane. The union-based root toes are widest just
 * below the floor; slicing them leaves the flat, planted footprint seen in the
 * reference instead of a rounded bulb hovering over the ground.
 */
function clipGeometryToGround(geometry, groundY) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const color = geometry.getAttribute('color');
  const index = geometry.index;
  if (!position || !index) return geometry;

  const vertexCount = position.count;
  const heights = new Float32Array(vertexCount);
  for (let i = 0; i < vertexCount; i++) heights[i] = position.getY(i);

  const outPositions = [];
  const outNormals = [];
  const outUvs = [];
  const outColors = [];
  const outIndices = [];
  const reused = new Int32Array(vertexCount).fill(-1);
  const hasUv = Boolean(uv);
  const hasColor = Boolean(color);
  const triangleCount = index.count / 3;

  const pushOriginal = (i) => {
    const cached = reused[i];
    if (cached !== -1) return cached;
    const next = outPositions.length / 3;
    outPositions.push(position.getX(i), heights[i], position.getZ(i));
    if (normal) outNormals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    if (hasUv) outUvs.push(uv.getX(i), uv.getY(i));
    if (hasColor) outColors.push(color.getX(i), color.getY(i), color.getZ(i));
    reused[i] = next;
    return next;
  };

  const pushIntersection = (a, b, t) => {
    const next = outPositions.length / 3;
    outPositions.push(
      position.getX(a) + (position.getX(b) - position.getX(a)) * t,
      groundY,
      position.getZ(a) + (position.getZ(b) - position.getZ(a)) * t,
    );
    if (normal) {
      const nx = normal.getX(a) + (normal.getX(b) - normal.getX(a)) * t;
      const ny = normal.getY(a) + (normal.getY(b) - normal.getY(a)) * t;
      const nz = normal.getZ(a) + (normal.getZ(b) - normal.getZ(a)) * t;
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      outNormals.push(nx / length, ny / length, nz / length);
    }
    if (hasUv) {
      outUvs.push(uv.getX(a) + (uv.getX(b) - uv.getX(a)) * t, uv.getY(a) + (uv.getY(b) - uv.getY(a)) * t);
    }
    if (hasColor) {
      outColors.push(
        color.getX(a) + (color.getX(b) - color.getX(a)) * t,
        color.getY(a) + (color.getY(b) - color.getY(a)) * t,
        color.getZ(a) + (color.getZ(b) - color.getZ(a)) * t,
      );
    }
    return next;
  };

  for (let t = 0; t < triangleCount; t++) {
    const a = index.getX(t * 3);
    const b = index.getX(t * 3 + 1);
    const c = index.getX(t * 3 + 2);
    const va = heights[a] >= groundY;
    const vb = heights[b] >= groundY;
    const vc = heights[c] >= groundY;
    if (!va && !vb && !vc) continue;
    if (va && vb && vc) {
      outIndices.push(pushOriginal(a), pushOriginal(b), pushOriginal(c));
      continue;
    }

    const source = [a, b, c];
    const above = [va, vb, vc];
    const polygon = [];
    for (let k = 0; k < 3; k++) {
      const current = source[k];
      const next = source[(k + 1) % 3];
      const currentAbove = above[k];
      const nextAbove = above[(k + 1) % 3];
      if (currentAbove) polygon.push({ source: current });
      if (currentAbove !== nextAbove) {
        const span = heights[next] - heights[current];
        const factor = Math.abs(span) < 1e-8 ? 0 : (groundY - heights[current]) / span;
        polygon.push({ a: current, b: next, t: factor });
      }
    }

    if (polygon.length < 3) continue;
    const first = polygon[0].source !== undefined
      ? pushOriginal(polygon[0].source)
      : pushIntersection(polygon[0].a, polygon[0].b, polygon[0].t);
    for (let p = 1; p < polygon.length - 1; p++) {
      const item = polygon[p];
      const following = polygon[p + 1];
      const second = item.source !== undefined
        ? pushOriginal(item.source)
        : pushIntersection(item.a, item.b, item.t);
      const third = following.source !== undefined
        ? pushOriginal(following.source)
        : pushIntersection(following.a, following.b, following.t);
      outIndices.push(first, second, third);
    }
  }

  if (!outIndices.length) return geometry;

  const clipped = new THREE.BufferGeometry();
  clipped.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
  if (normal) clipped.setAttribute('normal', new THREE.Float32BufferAttribute(outNormals, 3));
  if (hasUv) clipped.setAttribute('uv', new THREE.Float32BufferAttribute(outUvs, 2));
  if (hasColor) clipped.setAttribute('color', new THREE.Float32BufferAttribute(outColors, 3));
  clipped.setIndex(new THREE.BufferAttribute(new Uint32Array(outIndices), 1));
  clipped.computeBoundingSphere();
  return clipped;
}

/** A neutral, grayscale bark texture tinted by the material color. */
let lastBarkCanvas;

function paintBark(seed, softGrain, bleach) {
  if (lastBarkCanvas?.seed === seed && lastBarkCanvas.softGrain === softGrain && lastBarkCanvas.bleach === bleach) {
    return lastBarkCanvas.canvas;
  }
  const width = 512;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rng = new Rng(`${seed}:bark-texture`);

  ctx.fillStyle = '#e8dcc9';
  ctx.fillRect(0, 0, width, height);

  // Broad tonal drift, so the bark is not a flat wall of color.
  for (let i = 0; i < 60; i++) {
    const x = rng.range(0, width);
    const y = rng.range(0, height);
    const r = rng.range(40, 190);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng.chance(0.55);
    gradient.addColorStop(0, dark ? 'rgba(66,53,43,0.055)' : 'rgba(255,248,238,0.05)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Long vertical fibers.
  for (let i = 0; i < 420; i++) {
    const x = rng.range(-20, width + 20);
    const y = rng.range(-80, height + 80);
    const length = rng.range(60, 380);
    const widthLine = rng.range(0.7, 5.2);
    const dark = rng.chance(0.68);
    const alpha = rng.range(0.06, dark ? 0.42 : 0.22);
    const drift = rng.range(-14, 14);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + drift * 0.4,
      y + length * 0.3,
      x - drift * 0.3,
      y + length * 0.7,
      x + drift,
      y + length,
    );
    ctx.strokeStyle = dark ? `rgba(52,41,33,${alpha})` : `rgba(255,247,235,${alpha})`;
    ctx.lineWidth = widthLine;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Short cracks and broken ridges.
  for (let i = 0; i < 150; i++) {
    const x = rng.range(0, width);
    const y = rng.range(0, height);
    const length = rng.range(20, 110);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + rng.range(-7, 7),
      y + length * 0.35,
      x + rng.range(-10, 10),
      y + length * 0.7,
      x + rng.range(-5, 5),
      y + length,
    );
    ctx.strokeStyle = `rgba(43,34,27,${rng.range(0.14, 0.42)})`;
    ctx.lineWidth = rng.range(0.5, 1.6);
    ctx.stroke();
  }

  // Fine grain.
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const grain = (rng.float() - 0.5) * 26;
    data[i] = clamp(data[i] + grain, 0, 255);
    data[i + 1] = clamp(data[i + 1] + grain, 0, 255);
    data[i + 2] = clamp(data[i + 2] + grain, 0, 255);
  }
  ctx.putImageData(image, 0, 0);
  if (softGrain) {
    // Let sculpted relief carry the contrast on smoother bark.
    ctx.fillStyle = 'rgba(247,229,205,0.58)';
    ctx.fillRect(0, 0, width, height);
  }

  if (bleach > 0) {
    const scars = rng.fork('bleached-bark');
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = `rgba(50,39,31,${bleach ** 3 * scars.range(0.32, 0.95)})`;
      ctx.beginPath();
      ctx.ellipse(scars.range(0, width), scars.range(0, height), scars.range(6, 48),
        scars.range(1, 5), scars.range(-0.12, 0.12), 0, TAU);
      ctx.fill();
    }
  }
  lastBarkCanvas = { seed, softGrain, bleach, canvas };
  return canvas;
}

function createBarkTexture(seed, softGrain, bleach) {
  const texture = new THREE.CanvasTexture(paintBark(seed, softGrain, bleach));
  texture.colorSpace = THREE.SRGBColorSpace;
  // Mirror instead of repeat: the painted fibers do not tile edge-to-edge, and a
  // mirrored copy hides that seam so the trunk has no horizontal band.
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function palmScar(x, y, z, height, phase) {
  const t = y / height;
  const band = t * 11.4 + Math.sin(t * 13 + phase) * 0.26 + x * 0.22 + z * 0.19;
  const across = band - Math.floor(band);
  const lip = smoothstep(0.56, 0.85, across) * (1 - smoothstep(0.88, 1, across));
  return lip * smoothstep(0.46, 0.95, y) * (1 - smoothstep(0.93, 1, t));
}

function shadePalmBark(geometry, params, height, phase) {
  const position = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const scar = palmScar(position.getX(i), y, position.getZ(i), height, phase);
    const foot = 0.79 + 0.21 * smoothstep(0, 1.12, y);
    const collar = 1 - 0.22 * smoothstep(0.88, 1, y / height);
    const shade = (0.83 + scar * params.barkRidge * 0.17) * foot * collar;
    colors.setXYZ(i, shade, shade, shade);
  }
}

// Voxelization uses the same source surface at every quality. Reduce the
// welded result instead, so a quality change cannot alter the voxel shell.
function woodSegments(params, high, low, depth = 0) {
  if (params.voxelize && depth <= Math.round(params.voxelDepth)) return high;
  return Math.round(low + (high - low) * params.quality / 100);
}

/** Hand-built trunk so the buttress lobes stay locked to world-space angles. */
function createTrunkGeometry(params, trunk, noise, seedPhase) {
  const willow = params.species === 'willow';
  const baobab = params.species === 'baobab';
  const palm = params.species === 'palm';
  const radialSegments = woodSegments(params, palm ? 14 : willow ? 64 : 40, palm ? 8 : willow ? 16 : 12);
  const rings = woodSegments(params, palm ? 160 : 96, palm ? 48 : 24);
  const curve = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const ridgeCount = 9 + Math.round(params.barkRidge * 4);
  const knotAngle = Math.PI * 0.5 + Math.sin(seedPhase) * 0.68;
  const age = ((params.age ?? 50) - 50) / 50;
  const knots = [];
  if (params.knots && !palm) {
    const stream = new Rng(params.seed).fork('trunk-knots');
    for (let i = 0; i < Math.round(params.knots); i++) {
      knots.push({
        angle: Math.PI / 2 + i * 2.4 + stream.range(-0.38, 0.38),
        t: [0.61, 0.35, 0.52, 0.27, 0.69, 0.43][i] + stream.range(-0.03, 0.03),
        size: stream.range(0.8, 1.12),
      });
    }
  }

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const center = curve.getPoint(t);
    const radiusBase = interpolateRadius(trunk.radii, t);
    const groundDistance = Math.max(0, center.y);
    const ao = 0.76 + 0.24 * smoothstep(0, 1.5, groundDistance);
    // Let the geometry noise fade out near the base, where the root sleeve
    // takes over, so the two surfaces can meet cleanly.
    const surfaceNoise = smoothstep(0.9, 1.3, groundDistance);
    // Keep the original relief where the root and fork sleeves meet the tube.
    const carved = willow
      ? smoothstep(0.16, 0.37, t) * (1 - smoothstep(0.76, 1, t))
      : 0;
    const knot = willow ? carved * (1 + Math.min(0, age))
      : palm ? 0 : Math.max(0, age) * smoothstep(0.21, 0.34, t) * (1 - smoothstep(0.58, 0.74, t));

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * TAU;
      const ridgeNoise = noise.fbm(Math.cos(theta) * 1.9, center.y * 0.55, Math.sin(theta) * 1.9, 3);
      const ridgeWave = Math.sin(theta * ridgeCount + ridgeNoise * 4.5);
      const fineWave = Math.sin(theta * (ridgeCount * 2.3) + center.y * 0.8 + ridgeNoise * 6);
      let relief = 0.085 * ridgeWave + 0.028 * fineWave;
      const groove = ridgeWave * 0.5 + 0.5;
      let shade = 0.58 + groove * 0.42 + 0.04 * fineWave;
      if (knot > 0) {
        const across = Math.atan2(Math.sin(theta - knotAngle), Math.cos(theta - knotAngle));
        const knotY = (t - 0.45) / 0.13;
        const eye = Math.hypot((across - knotY * 0.08) / (0.28 + Math.max(0, age) * 0.13), knotY);
        const twist = 0.72 * Math.sin(t * 5.7 + seedPhase) + 0.2 * knotY * Math.exp(-eye * eye);
        const grain = theta * 7 + twist + ridgeNoise * 2.8;
        const channel = ((1 - Math.cos(grain)) * 0.5) ** 3;
        const lip = Math.exp(-(((eye - 0.88) / 0.28) ** 2));
        const hollow = Math.exp(-eye * eye * 2.8);
        relief = THREE.MathUtils.lerp(relief, 0.075 - 0.20 * channel + lip * 0.12 - hollow * 0.17, knot);
        shade = THREE.MathUtils.lerp(shade, 0.97 - 0.4 * channel + 0.12 * lip - 0.32 * hollow, knot);
      }

      if (palm) {
        const scar = palmScar(
          center.x + Math.cos(theta) * radiusBase,
          center.y,
          center.z + Math.sin(theta) * radiusBase,
          trunk.fork.y,
          seedPhase,
        );
        relief = scar * 0.18;
      }
      let bump = 0;
      for (const scar of knots) {
        const dy = (t - scar.t) / (0.093 * scar.size);
        if (Math.abs(dy) > 1.6) continue;
        const width = baobab ? Math.min(0.32, trunk.fork.y * 0.073 / radiusBase) : 0.39;
        const dx = 2 * Math.sin((theta - scar.angle) / 2) / (width * scar.size);
        const d = Math.hypot(dx, dy);
        if (d > 1.6) continue;
        const lip = Math.exp(-(((d - 0.85) / 0.31) ** 2));
        const pit = 1 - smoothstep(0.25, 0.76, d);
        // Keep the eye above the overlapping base sleeve and recess it
        // relative to the rim, so the sleeve never cuts through the center.
        bump += 0.23 * lip + 0.055 * pit;
        shade *= 1 + 0.36 * lip - 0.83 * pit;
      }
      if (baobab) bump *= Math.min(1, 0.41 / radiusBase);
      const radial = radiusBase * (1 + params.barkRidge * relief + bump);
      const x = center.x + Math.cos(theta) * radial;
      const z = center.z + Math.sin(theta) * radial;
      const y =
        center.y +
        (palm ? 0 : noise.fbm(theta * 2.2, t * 5.5, seedPhase, 2) * 0.018 * (1 - t * 0.6) * surfaceNoise);

      positions.push(x, y, z);
      uvs.push((j / radialSegments) * 2.4, center.y * 0.62 + ridgeNoise * 0.012);

      colors.push(shade * ao, shade * ao, shade * ao);
    }
  }

  // Rounded fork head. The trunk closes into a domed knuckle instead of a flat
  // lid, so the primary limbs appear to grow out of solid wood.
  const domeRings = 4;
  const topRadius = interpolateRadius(trunk.radii, 1);
  const domeHeight = topRadius * 0.3;
  const topCenter = curve.getPoint(1);
  const topRingStart = positions.length / 3;

  for (let k = 1; k <= domeRings; k++) {
    const s = k / domeRings;
    const domeRadius = topRadius * Math.pow(Math.cos((s * Math.PI) / 2), 0.75);
    const domeY = topCenter.y + Math.sin((s * Math.PI) / 2) * domeHeight;
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * TAU;
      const ridgeNoise = noise.fbm(Math.cos(theta) * 1.9, topCenter.y * 0.55, Math.sin(theta) * 1.9, 3);
      const ridgeWave = Math.sin(theta * ridgeCount + ridgeNoise * 4.5);
      const radial = palm ? domeRadius : domeRadius * (1 + params.barkRidge * 0.03 * ridgeWave);
      positions.push(topCenter.x + Math.cos(theta) * radial, domeY, topCenter.z + Math.sin(theta) * radial);
      uvs.push((j / radialSegments) * 2.4, domeY * 0.62 + ridgeNoise * 0.012);
      const groove = ridgeWave * 0.5 + 0.5;
      const shade = (0.66 + groove * 0.28) * 0.94;
      colors.push(shade, shade, shade);
    }
  }

  // Floor cap on the buried base ring. It normally sits under the contact
  // shadow, but it keeps a low orbit from ever seeing into the trunk.
  const baseCenter = curve.getPoint(0);
  const baseCap = positions.length / 3;
  positions.push(baseCenter.x, baseCenter.y, baseCenter.z);
  uvs.push(0.5, 0);
  colors.push(0.5, 0.5, 0.5);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(j, j + 1, baseCap);
  }

  // Rings run counter-clockwise in XZ (cos, sin) while ring index grows upward,
  // so the quads are wound a, c, b / b, c, d to keep the normals pointing out.
  const stride = radialSegments + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = i * stride + j + 1;
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + j + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Stitch the main tube into the dome.
  for (let k = 0; k < domeRings; k++) {
    const ringA = k === 0 ? rings * stride : topRingStart + (k - 1) * stride;
    const ringB = topRingStart + k * stride;
    for (let j = 0; j < radialSegments; j++) {
      const a = ringA + j;
      const b = ringA + j + 1;
      const c = ringB + j;
      const d = ringB + j + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Dome apex.
  const apex = positions.length / 3;
  positions.push(topCenter.x, topCenter.y + domeHeight, topCenter.z);
  uvs.push(0.5, 0.5);
  colors.push(0.92, 0.92, 0.92);
  const domeLastRing = topRingStart + (domeRings - 1) * stride;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(domeLastRing + j + 1, domeLastRing + j, apex);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (palm) {
    const normal = geometry.getAttribute('normal');
    const joined = new THREE.Vector3();
    const other = new THREE.Vector3();
    for (let i = 0; i <= rings + domeRings; i++) {
      const first = i * stride;
      const last = first + radialSegments;
      joined.fromBufferAttribute(normal, first).add(other.fromBufferAttribute(normal, last)).normalize();
      normal.setXYZ(first, joined.x, joined.y, joined.z);
      normal.setXYZ(last, joined.x, joined.y, joined.z);
    }
  }
  return geometry;
}

function orthonormal(tangent) {
  const reference = Math.abs(tangent.y) > 0.94 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  return new THREE.Vector3().crossVectors(reference, tangent).normalize();
}

/** Generic swept tube with parallel transport frames. */
function createBranchGeometry(branch, params, noise, seedPhase, draft) {
  const curve = new THREE.CatmullRomCurve3(branch.points, false, 'catmullrom', 0.4);
  if (draft) curve.arcLengthDivisions = 12;
  const length = Math.max(0.12, curve.getLength());
  const carved = (params.species === 'willow' || params.species === 'deadwood') && branch.depth === 1;
  const sides = carved ? 24 : branch.depth === 1 ? 14 : branch.depth === 2 ? 10 : branch.depth === 3 ? 8 : 6;
  const voxelLevel = branch.stilt ? 0 : branch.depth;
  const radialSegments = woodSegments(params, sides, Math.max(4, Math.ceil(sides / 3)), voxelLevel);
  const fullRings = clamp(Math.ceil(length * 7) + 3, 5, 22);
  // Sample every stilt control point, including the foot on the soil plane.
  const rings = branch.stilt ? 6 * woodSegments(params, 4, 2, voxelLevel)
    : woodSegments(params, fullRings, Math.ceil(fullRings * 0.4), voxelLevel);
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  let previousTangent = curve.getTangent(0).normalize();
  let normal = orthonormal(previousTangent);
  const quaternion = new THREE.Quaternion();

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    quaternion.setFromUnitVectors(previousTangent, tangent);
    normal.applyQuaternion(quaternion);
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    previousTangent = tangent;

    const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    let radius = interpolateRadius(branch.radii, t);
    // Root flare where the branch grows out of its parent. The first ring is
    // fully buried in the parent, so the swelling peaks just as the tube breaks
    // through that surface. It fills the crotch with a fillet instead of
    // butting a uniform tube against the trunk. The flare is strongest on the
    // upper side of the tube, which is the crotch that needs filling; the
    // underside keeps a tighter, more bark-like ridge.
    const flareStrength = branch.depth === 1 ? 0.5 : branch.depth === 2 ? 0.16 : 0.1;
    const flare = Math.sin(Math.PI * clamp(t / 0.42, 0, 1));
    const flareAmount = flareStrength * flare * flare;
    radius *= 1 - 0.18 * smoothstep(0.92, 1, t);

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * TAU;
      const ridgeNoise = noise.fbm(Math.cos(theta) * 1.6 + seedPhase, center.y * 0.8, Math.sin(theta) * 1.6, 2);
      const ridge = carved
        ? Math.sin(theta * 5 + Math.sin(t * 5 + seedPhase) * 0.6 + ridgeNoise * 3.4)
        : Math.sin(theta * 8 + ridgeNoise * 3.4);
      const upness = normal.y * Math.cos(theta) + binormal.y * Math.sin(theta);
      const spread = 1 + flareAmount * (0.3 + 0.7 * Math.max(0, upness));
      const relief = carved ? 0.084 * smoothstep(0.06, 0.28, t) : 0.014;
      const radial = radius * spread * (1 + params.barkRidge * relief * ridge);
      const x = center.x + (normal.x * Math.cos(theta) + binormal.x * Math.sin(theta)) * radial;
      const y = center.y + (normal.y * Math.cos(theta) + binormal.y * Math.sin(theta)) * radial;
      const z = center.z + (normal.z * Math.cos(theta) + binormal.z * Math.sin(theta)) * radial;

      // Splinter the final ring along its axis. Periodic teeth keep the UV
      // seam closed and the fan cap seals the end for the voxel flood fill.
      const splinter = branch.broken && i === rings
        ? radius * (Math.sin(theta * 3 + seedPhase) * 0.62 + Math.cos(theta * 7) * 0.41)
        : 0;
      positions.push(x + tangent.x * splinter, y + tangent.y * splinter, z + tangent.z * splinter);
      uvs.push((j / radialSegments) * 1.4, t * length * 0.55 + seedPhase * 0.01);
      const shade = 0.78 + (ridge * 0.5 + 0.5) * 0.22;
      colors.push(shade, shade, shade);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = i * stride + j + 1;
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + j + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Cap the embedded start of the tube so no backface is ever visible where it
  // meets its parent.
  const startCenter = curve.getPoint(0);
  const startCapIndex = positions.length / 3;
  positions.push(startCenter.x, startCenter.y, startCenter.z);
  uvs.push(0.5, 0);
  colors.push(0.7, 0.7, 0.7);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(j + 1, j, startCapIndex);
  }

  // Tip cap.
  const tipCenter = curve.getPoint(1);
  const capIndex = positions.length / 3;
  positions.push(tipCenter.x, tipCenter.y, tipCenter.z);
  uvs.push(0.5, 1);
  if (branch.broken) colors.push(1.65, 1.32, 0.88);
  else colors.push(0.62, 0.62, 0.62);
  const lastRing = rings * stride;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(lastRing + j, lastRing + j + 1, capIndex);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/* --------------------------------------------------------- root sleeve */

/**
 * The root flare is an implicit smooth union of the lower trunk and its toe
 * chains, polygonised with marching cubes. A small inward inset keeps the skin
 * under the trunk's surface except where a toe protrudes, so the toes grow out
 * of the trunk as one continuous surface instead of separate welded tubes.
 */
function createRootSleeve(params, skeleton, noise, phase, draft) {
  const trunk = skeleton.trunk;
  const palm = params.species === 'palm';
  const base = trunk.points[0];
  const { roots } = skeleton;
  // Only the lower trunk contributes to the base union; trim the rest.
  let trunkSlice = trunk.points.length;
  for (let i = 0; i < trunk.points.length; i++) {
    if (trunk.points[i].y > 1.9) {
      trunkSlice = i + 1;
      break;
    }
  }
  const chains = [];
  const bounds = new THREE.Box3();
  const corner = new THREE.Vector3();
  const addChain = (points, radii, secondary = false) => {
    const box = new THREE.Box3();
    // The radius varies linearly between endpoints, so the endpoint spheres
    // bound each tapered segment, including the rounded nose of a root.
    for (const [i, point] of points.entries()) {
      box.expandByPoint(corner.setScalar(-radii[i]).add(point));
      box.expandByPoint(corner.setScalar(radii[i]).add(point));
    }
    bounds.union(box);
    chains.push({ ...packChain(points, radii), box, secondary });
  };
  const baobab = skeleton.species === 'baobab';
  addChain(trunk.points.slice(0, trunkSlice), trunk.radii.slice(0, trunkSlice));
  for (const root of roots.chains) addChain(root.points, root.radii, root.secondary);

  const blend = Math.max(
    0.12,
    params.trunkRadius * 0.62,
    roots.maxThick * 1.15,
  );
  const center = bounds.getCenter(new THREE.Vector3());
  const extent = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const footprint = Math.max(extent.x, extent.z);
  const fineTips = params.secondaryRoots > 0 || params.rootLength > 125 || params.rootThickness < 85;
  const fullResolution = fineTips ? 96 : footprint > 1.15 ? 88 : footprint > 0.8 ? 72 : 64;
  const resolution = draft ? 18 : woodSegments(params, fullResolution, fineTips ? 72 : Math.ceil(fullResolution * 0.65));
  // The smooth union and bark relief can extend past the raw chains. Leave
  // empty samples on every side as MarchingCubes skips its outermost cells.
  extent.addScalar(blend + Math.max(...trunk.radii) * 0.12)
    .multiplyScalar(resolution / (resolution - 6));
  // Skip distant forks outside the blending and normal sampling band.
  const band = extent.length() * 4 / resolution + params.trunkRadius * 0.14;
  for (const chain of chains) {
    chain.blend = chain.secondary ? roots.maxThick * 0.42 : blend;
    chain.box.expandByScalar(chain.blend * 2 + band);
  }
  const ridgeCount = 9 + Math.round(params.barkRidge * 4);
  const forkY = Math.max(0.001, trunk.fork.y);

  const material = new THREE.MeshBasicMaterial();
  const cubes = new MarchingCubes(resolution, material, false, false, draft ? 10000 : 120000);
  cubes.isolation = 0;

  const half = resolution / 2;
  const row = [];
  // Rounded capsules can protrude through narrow necks or tight bends.
  // Follow those trunk profiles horizontally, once per grid row.
  const profile = [];
  if (baobab || skeleton.species === 'bonsai' || skeleton.species === 'fantasy') {
    const curve = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
    for (let y = 0; y < resolution; y++) {
      const wy = center.y + ((y - half) / half) * extent.y;
      const t = clamp(wy / forkY, 0, 1);
      const radius = interpolateRadius(trunk.radii, t);
      const inset = radius * (0.02 + 0.37 * smoothstep(0.12, 0.48, t));
      profile.push({ center: curve.getPoint(t), radius: radius - inset, end: Math.max(-wy, wy - forkY * 0.64) });
    }
  }
  let index = 0;
  for (let z = 0; z < resolution; z++) {
    const wz = center.z + ((z - half) / half) * extent.z;
    for (let y = 0; y < resolution; y++) {
      const wy = center.y + ((y - half) / half) * extent.y;
      row.length = 0;
      for (let c = 1; c < chains.length; c++) {
        const { min, max } = chains[c].box;
        if (wy >= min.y && wy <= max.y && wz >= min.z && wz <= max.z) row.push(chains[c]);
      }
      for (let x = 0; x < resolution; x++, index++) {
        const wx = center.x + ((x - half) / half) * extent.x;
        const slice = profile[y];
        let distance = slice
          ? Math.max(slice.end, Math.sqrt((wx - slice.center.x) ** 2 + (wz - slice.center.z) ** 2) - slice.radius)
          : chainDistance(chains[0], wx, wy, wz);
        for (let c = 0; c < row.length; c++) {
          const chain = row[c];
          if (wx < chain.box.min.x || wx > chain.box.max.x) continue;
          distance = smoothMin(distance, chainDistance(chain, wx, wy, wz), chain.blend);
        }
        // Stay just under the trunk's groove line in the root zone, then dive
        // deeper near the top of the sleeve so its edge is completely hidden.
        const depth = palm
          ? 0.011 + params.trunkRadius * 0.36 * smoothstep(0.32, 0.93, wy)
          : 0.006 + 0.05 * smoothstep(0.9, 1.35, wy);
        let field = -(distance + depth);
        // Follow the trunk's carved ridges, so the overlap disappears into the
        // same furrows instead of reading as a clean horizontal boundary.
        if (!palm && Math.abs(distance + depth) < 0.12) {
          const theta = Math.atan2(wz - base.z, wx - base.x);
          const radiusBase = interpolateRadius(trunk.radii, clamp(wy / forkY, 0, 1));
          const ridgeNoise = noise.fbm(Math.cos(theta) * 1.9, wy * 0.55, Math.sin(theta) * 1.9, 3);
          const ridgeWave = Math.sin(theta * ridgeCount + ridgeNoise * 4.5);
          const fineWave = Math.sin(theta * (ridgeCount * 2.3) + wy * 0.8 + ridgeNoise * 6);
          // A trunk-sized groove can cut all the way through a small fork.
          const strength = fineTips
            ? 1 - 0.94 * smoothstep(0.93, 1.48, Math.hypot(wx - base.x, wz - base.z) / params.trunkRadius)
            : 1;
          field += params.barkRidge * (0.085 * ridgeWave + 0.028 * fineWave) * radiusBase * strength;
        }
        cubes.field[index] = field;
      }
    }
  }

  cubes.update();

  const count = cubes.count;
  if (!count) {
    cubes.geometry.dispose();
    material.dispose();
    return null;
  }

  const sourcePositions = cubes.positionArray;
  const sourceNormals = cubes.normalArray;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const x = center.x + sourcePositions[o] * extent.x;
    const y = center.y + sourcePositions[o + 1] * extent.y;
    const z = center.z + sourcePositions[o + 2] * extent.z;
    positions[o] = x;
    positions[o + 1] = y;
    positions[o + 2] = z;

    const nx = sourceNormals[o] / extent.x;
    const ny = sourceNormals[o + 1] / extent.y;
    const nz = sourceNormals[o + 2] / extent.z;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    normals[o] = nx / length;
    normals[o + 1] = ny / length;
    normals[o + 2] = nz / length;

    const theta = Math.atan2(z - base.z, x - base.x);
    const u = (((theta / TAU) % 1) + 1) % 1;
    uvs[i * 2] = u * 2.4;
    uvs[i * 2 + 1] = y * 0.62;

    const ridgeNoise = noise.fbm(Math.cos(theta) * 1.9, y * 0.55, Math.sin(theta) * 1.9, 3);
    const ridgeWave = Math.sin(theta * ridgeCount + ridgeNoise * 4.5);
    const fineWave = Math.sin(theta * (ridgeCount * 2.3) + y * 0.8 + ridgeNoise * 6);
    const groove = ridgeWave * 0.5 + 0.5;
    const ao = 0.76 + 0.24 * smoothstep(0, 1.5, y);
    const shade = (0.58 + groove * 0.42 + 0.04 * fineWave) * ao;
    colors[o] = shade;
    colors[o + 1] = shade;
    colors[o + 2] = shade;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const indices = new Uint32Array(count);
  for (let i = 0; i < count; i++) indices[i] = i;
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();

  cubes.geometry.dispose();
  material.dispose();
  return geometry;
}

/* ------------------------------------------------------- fork blending */

/**
 * Pack a polyline into a flat list of tapered cylinder segments. The distance
 * functions below only need endpoints, direction, radius, and inverse length,
 * so keeping this in one typed array avoids allocations inside the field loop.
 */
function packChain(points, radii) {
  const count = Math.max(0, points.length - 1);
  const data = new Float32Array(count * 10);
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const lengthSq = Math.max(1e-8, dx * dx + dy * dy + dz * dz);
    const o = i * 10;
    data[o] = a.x;
    data[o + 1] = a.y;
    data[o + 2] = a.z;
    data[o + 3] = dx;
    data[o + 4] = dy;
    data[o + 5] = dz;
    data[o + 6] = radii[i];
    data[o + 7] = radii[i + 1];
    data[o + 8] = 1 / lengthSq;
  }
  return { data, count };
}

function chainDistance(chain, x, y, z) {
  const data = chain.data;
  let best = Infinity;
  for (let i = 0, o = 0; i < chain.count; i++, o += 10) {
    const ax = data[o];
    const ay = data[o + 1];
    const az = data[o + 2];
    const vx = data[o + 3];
    const vy = data[o + 4];
    const vz = data[o + 5];
    let t = ((x - ax) * vx + (y - ay) * vy + (z - az) * vz) * data[o + 8];
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const dx = x - (ax + vx * t);
    const dy = y - (ay + vy * t);
    const dz = z - (az + vz * t);
    const radius = data[o + 6] + (data[o + 7] - data[o + 6]) * t;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) - radius;
    if (distance < best) best = distance;
  }
  return best;
}

function smoothMin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/**
 * The trunk and each primary limb are authored as separate swept tubes. Where
 * they intersect, the two surfaces cut through each other and read as sticks
 * pushed into a post. This polygonises a smooth implicit union of the same
 * centre lines and insets it slightly. Most of that skin hides inside the
 * tubes; only the concave crotch, where the union bulges outward, rises above
 * the bark. The patch therefore meets the original surfaces from underneath
 * instead of ending in a collar around the trunk, and the branch roots flow
 * into the trunk as one piece of wood.
 */
function createForkSleeve(params, skeleton, noise, draft) {
  const trunk = skeleton.trunk;
  const limbs = skeleton.branches.filter((branch) => branch.depth === 1 && !branch.snag);
  if (limbs.length < 2) return null;

  const fork = trunk.fork.clone();
  let maxLimbRadius = 0;
  let lowestJoin = trunk.fork;
  for (const limb of limbs) {
    maxLimbRadius = Math.max(maxLimbRadius, limb.radii[0]);
    if (limb.points[0].y < lowestJoin.y) lowestJoin = limb.points[0];
  }
  // Willow boughs leave the trunk at staggered heights. Centre the blending
  // volume between their lowest attachment and the tip of the trunk.
  const willow = skeleton.species === 'willow';
  if (willow) fork.lerp(lowestJoin, 0.5);

  // A box big enough to contain the crotch and the first stretch of every
  // primary limb. The skin dives inside the tubes before reaching its walls.
  const radius = THREE.MathUtils.clamp(
    Math.max(willow ? fork.distanceTo(lowestJoin) + 0.42 : 0.5, trunk.topRadius * 3.0, maxLimbRadius * 3.0),
    0.45,
    skeleton.species === 'baobab' ? 2.9 : 0.85,
  );
  const blend = Math.max(0.075, trunk.topRadius * 1.3, maxLimbRadius * 1.1);
  // Hide under the bark of the thickest tube at the joint, not just the trunk.
  const inset = Math.max(0.012, Math.max(trunk.topRadius, maxLimbRadius) * 0.22);
  const fullResolution = radius > 0.75 ? 88 : radius > 0.55 ? 72 : 56;
  const resolution = draft ? 16 : woodSegments(params, fullResolution, Math.ceil(fullResolution * 0.65));

  // Only the neck contributes to the baobab fork. The wider trunk below
  // already hides the joint and needs no additional blending surface.
  const neck = skeleton.species === 'baobab'
    ? packChain(trunk.points.slice(-6), trunk.radii.slice(-6).map(r => Math.min(r, trunk.topRadius)))
    : packChain(trunk.points, trunk.radii);
  const chains = [neck];
  for (const limb of limbs) chains.push(packChain(limb.points, limb.radii));

  const material = new THREE.MeshBasicMaterial();
  const cubes = new MarchingCubes(resolution, material, false, false, draft ? 6000 : 80000);
  cubes.isolation = 0;

  const half = resolution / 2;
  let index = 0;
  for (let z = 0; z < resolution; z++) {
    const wz = fork.z + ((z - half) / half) * radius;
    for (let y = 0; y < resolution; y++) {
      const wy = fork.y + ((y - half) / half) * radius;
      for (let x = 0; x < resolution; x++, index++) {
        const wx = fork.x + ((x - half) / half) * radius;
        // Blend only the two closest surfaces. Chaining a smooth minimum over
        // every limb would add a little extra thickness for each one and turn
        // the fork into a bulb.
        let first = Infinity;
        let second = Infinity;
        for (let c = 0; c < chains.length; c++) {
          const distance = chainDistance(chains[c], wx, wy, wz);
          if (distance < first) {
            second = first;
            first = distance;
          } else if (distance < second) {
            second = distance;
          }
        }
        const distance = smoothMin(first, second, blend);
        // A constant inward inset hides the skin inside both tubes everywhere
        // except the concave crotch, where the smooth union bulges outward. The
        // patch therefore meets the bark from underneath instead of ending in
        // a visible cuff around the trunk.
        cubes.field[index] = -(distance + inset);
      }
    }
  }

  cubes.update();

  const count = cubes.count;
  if (!count) {
    cubes.geometry.dispose();
    material.dispose();
    return null;
  }

  const sourcePositions = cubes.positionArray;
  const sourceNormals = cubes.normalArray;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const x = fork.x + sourcePositions[o] * radius;
    const y = fork.y + sourcePositions[o + 1] * radius;
    const z = fork.z + sourcePositions[o + 2] * radius;
    positions[o] = x;
    positions[o + 1] = y;
    positions[o + 2] = z;

    const nx = sourceNormals[o];
    const ny = sourceNormals[o + 1];
    const nz = sourceNormals[o + 2];
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    normals[o] = nx / length;
    normals[o + 1] = ny / length;
    normals[o + 2] = nz / length;

    // One continuous cylindrical mapping around the trunk. Sampling each
    // vertex's own nearest limb would jump between frames and paint visible
    // swirled bands across the crotch.
    const theta = Math.atan2(z - fork.z, x - fork.x);
    const u = (((theta / TAU) % 1) + 1) % 1;
    uvs[i * 2] = u * 2.4;
    uvs[i * 2 + 1] = y * 0.62;

    const ridgeNoise = noise.fbm(Math.cos(theta) * 1.9, y * 0.55, Math.sin(theta) * 1.9, 3);
    const ridgeWave = Math.sin(theta * 11 + ridgeNoise * 4.5);
    const shade = 0.72 + (ridgeWave * 0.5 + 0.5) * 0.24;
    colors[o] = shade;
    colors[o + 1] = shade;
    colors[o + 2] = shade;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const indices = new Uint32Array(count);
  for (let i = 0; i < count; i++) indices[i] = i;
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();

  cubes.geometry.dispose();
  material.dispose();
  return geometry;
}

/**
 * Wind weight baked per vertex: roots stay pinned while the fork and the twigs
 * carry the motion. The field is continuous in object space, so merged tubes,
 * the fork sleeve, and voxel remeshes all sway as one skin instead of tearing
 * at the joins.
 */
export function applyBarkBend(geometry, trunkHeight) {
  const position = geometry.getAttribute('position');
  geometry.computeBoundingBox();
  const top = Math.max(0.5, trunkHeight ?? geometry.boundingBox.max.y);
  const bends = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const radial = Math.hypot(position.getX(i), position.getZ(i));
    const height = Math.pow(clamp((y - 0.05) / (top * 0.92), 0, 1), 2.2);
    const reach = 0.85 + 0.15 * clamp(radial / (top * 0.32), 0, 1);
    bends[i] = height * reach;
  }
  geometry.setAttribute('bend', new THREE.BufferAttribute(bends, 1));
  return top;
}

/**
 * Long, slow harmonics only. Wood is heavy, so unlike the leaves it gets no
 * high-frequency shimmer -- just a deep cantilever sway and a gust pulse.
 */
function createBarkWind(params, height) {
  return {
    uTime: { value: 0 },
    uWind: { value: params.wind },
    uGust: { value: 0 },
    uSwayScale: { value: height * 0.0085 },
  };
}

// Exposed Deadwood buds follow the same world-space displacement as the twig.
export const woodWindGLSL = `
  uniform float uSwayScale;
  vec3 woodOffset(vec3 p, float weight) {
    float phase = p.x * 0.45 + p.z * 0.38;
    float sway = sin(uTime * 0.62 + phase) * 0.72 + sin(uTime * 1.05 + phase * 1.9) * 0.28;
    sway *= uWind * uSwayScale;
    sway += sin(uTime * 1.9 + phase) * uGust * uSwayScale * 0.45;
    return vec3(sway, 0.0, cos(uTime * 0.48 + phase * 1.2) * uWind * uSwayScale * 0.58) * weight;
  }`;

export function applyBarkWind(material, wind, fronds = false) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uWind = wind.uWind;
    shader.uniforms.uGust = wind.uGust;
    shader.uniforms.uSwayScale = wind.uSwayScale;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float bend;
        uniform float uTime;
        uniform float uWind;
        uniform float uGust;
        ${woodWindGLSL}
        ${fronds ? 'attribute float frondFlex;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += woodOffset(position, bend);
        ${fronds ? `
        float woodPhase = position.x * 0.45 + position.z * 0.38;
        // The rachis follows the trunk at its base and flexes toward the tip.
        transformed.y += (sin(uTime * 2.0 + woodPhase * 1.6) * uWind * 0.05
          + sin(uTime * 4.1 + woodPhase) * uGust * 0.07) * frondFlex;
        transformed.x += cos(uTime * 1.4 + woodPhase * 1.2) * uWind * 0.05 * frondFlex;` : ''}`,
      );
  };
  material.customProgramCacheKey = () => fronds ? 'palm-frond-wind' : 'tree-bark-wind-v2';
}

export async function buildWood(params, skeleton, draft = false) {
  const seed = params.seed;
  const noise = createNoise(`${seed}:bark-noise`);
  const phase = skeleton.roots.phase;
  const coreParts = skeleton.stems ? [cactusGeometry(skeleton.trunk, params)] : skeleton.canes
    ? skeleton.canes.map(cane => caneGeometry(cane, params))
    : [createTrunkGeometry(params, skeleton.trunk, noise, phase)];
  const tipParts = [];
  const voxelDepth = params.voxelize ? Math.max(0, Math.round(params.voxelDepth)) : Infinity;

  for (let i = 0; i < skeleton.branches.length; i++) {
    const branch = skeleton.branches[i];
    const geometry = skeleton.stems ? cactusGeometry(branch, params)
      : createBranchGeometry(branch, params, noise, phase + i * 1.73, draft);
    if (branch.depth > voxelDepth) tipParts.push(geometry);
    else coreParts.push(geometry);
  }

  // The base is one smooth implicit union of the trunk and root toes, so the
  // buttresses grow seamlessly out of the trunk.
  if (skeleton.species === 'mangrove') {
    // Even at voxel depth zero the stilts are structural wood. A solid
    // buttress sleeve would fill the open space underneath the trunk.
    for (const [i, root] of skeleton.roots.chains.entries()) {
      coreParts.push(createBranchGeometry(root, params, noise, phase + i * 2.4, draft));
    }
  } else if (!skeleton.canes && !skeleton.stems) {
    const rootSleeve = createRootSleeve(params, skeleton, noise, phase, draft);
    if (rootSleeve) coreParts.push(rootSleeve);
  }

  // One blended skin over the primary fork hides the tube intersections. A
  // conifer has no single crotch -- its whorls join the leader at many heights
  // -- so the sleeve is skipped there.
  const sleeve = skeleton.forkSleeve === false ? null : createForkSleeve(params, skeleton, noise, draft);
  if (sleeve) coreParts.push(sleeve);

  let coreGeometry = mergeGeometries(coreParts, false);
  for (const geometry of coreParts) geometry.dispose();

  let finalGeometry = coreGeometry;
  let voxelMesh = null;
  if (params.voxelize) {
    const { voxelizeBark } = await import('./voxelize.js');
    const result = await voxelizeBark(coreGeometry, {
      resolution: params.voxelResolution,
      meshDetail: params.voxelMeshDetail * (0.3 + 0.7 * params.quality / 100),
      base: skeleton.trunk.points[0],
      noise,
      barkRidge: params.barkRidge,
    });
    if (result) {
      finalGeometry = result.geometry;
      voxelMesh = result.voxelMesh;
      coreGeometry.dispose();
    }
  }

  // Branches deeper than the chosen level keep their authored tubes, so thin
  // twigs survive coarse voxel grids.
  if (tipParts.length) {
    const tipGeometry = mergeGeometries(tipParts, false);
    for (const geometry of tipParts) geometry.dispose();
    const merged = mergeGeometries([finalGeometry, tipGeometry], false);
    finalGeometry.dispose();
    tipGeometry.dispose();
    finalGeometry = merged;
  }

  // The root toes are widest just under the contact plane. Slicing the final
  // wood there gives the flat, planted footprint from the reference.
  const clipped = clipGeometryToGround(finalGeometry, 0.003);
  if (clipped !== finalGeometry) {
    finalGeometry.dispose();
    finalGeometry = clipped;
  }

  if (params.species === 'palm') shadePalmBark(finalGeometry, params, skeleton.trunk.fork.y, phase);
  if (skeleton.cap) {
    // The stalk and its flared foot share one ivory gradient across the seam.
    const { color, position, normal } = finalGeometry.attributes;
    const curve = new THREE.CatmullRomCurve3(skeleton.trunk.points, false, 'catmullrom', 0.45);
    const axis = new THREE.Vector3();
    const n = new THREE.Vector3();
    const radial = new THREE.Vector3();
    const center = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      const u = clamp(y / skeleton.trunk.fork.y, 0, 1);
      const t = smoothstep(0, 1, u);
      const shade = 0.45 + t * 0.4 + color.getX(i) * 0.09;
      color.setXYZ(i, shade, shade * 0.83, shade * (0.55 + 0.19 * t));
      if (y < 0.18 || u > 0.58) continue;
      curve.getPoint(u, center);
      radial.fromBufferAttribute(position, i).sub(center).setY(0);
      const distance = radial.length() / interpolateRadius(skeleton.trunk.radii, u);
      const blend = (1 - smoothstep(0.04, 0.44, Math.abs(distance - 1)))
        * smoothstep(0.18, 0.43, y) * (1 - smoothstep(0.4, 0.58, u));
      if (!blend) continue;
      curve.getTangent(u, axis);
      radial.normalize();
      radial.y = -radial.dot(axis) / Math.max(0.1, axis.y);
      n.fromBufferAttribute(normal, i).lerp(radial.normalize(), blend).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  if (params.species === 'deadwood' || params.moss) weatherWood(finalGeometry, skeleton.trunk, params, noise);
  const barkHeight = applyBarkBend(finalGeometry);
  return { geometry: finalGeometry, voxelMesh, barkHeight };
}

export function barkTint(params) {
  if (params.species === 'fantasy' && params.woodPalette !== 'brown') {
    return new THREE.Color().setHSL(0.72, 0.18, 0.98 - params.barkTone * 0.56, THREE.SRGBColorSpace);
  }
  if (params.species === 'cactus') {
    return new THREE.Color().setHSL(params.cactusHue / 360, 0.47, 0.43, THREE.SRGBColorSpace);
  }
  if (params.species === 'mangrove' && params.woodPalette !== 'brown') {
    return new THREE.Color().setHSL(0.038, 0.48, 0.32 + params.barkTone * 0.42, THREE.SRGBColorSpace);
  }
  if (params.species === 'baobab') {
    return new THREE.Color().setHSL(0.064, 0.26, 0.4 + params.barkTone * 0.36, THREE.SRGBColorSpace);
  }
  if (params.species === 'bamboo') {
    return new THREE.Color().setHSL(params.caneHue / 360, 0.56, 0.14 + params.barkTone * 0.54, THREE.SRGBColorSpace);
  }
  const palm = params.species === 'palm';
  const barkColor = new THREE.Color().setHSL(
    (palm ? 36 - params.barkTone * 7 : 33 - params.barkTone * 4) / 360,
    palm ? 0.61 + params.barkTone * 0.12 : 0.52 + params.barkTone * 0.16,
    palm ? 0.48 + params.barkTone * 0.12 : 0.55 + params.barkTone * 0.15,
    THREE.SRGBColorSpace,
  );

  if (params.species === 'deadwood') {
    barkColor.setHSL(0.075, 0.26 * (1 - params.bleach), 0.32 + params.barkTone * 0.36 + params.bleach * 0.32, THREE.SRGBColorSpace);
  }
  return barkColor;
}

export function createBarkMesh(params, { geometry, voxelMesh, barkHeight }) {
  const softGrain = ['palm', 'willow', 'bamboo', 'baobab'].includes(params.species);
  const map = params.species === 'cactus' || (params.species === 'fantasy' && params.fantasyForm === 'cap') ? null
    : createBarkTexture(params.seed, softGrain, params.species === 'deadwood' ? params.bleach : 0);
  const bumpMap = map?.clone() ?? null;
  if (bumpMap) {
    bumpMap.colorSpace = THREE.NoColorSpace;
    bumpMap.needsUpdate = true;
  }
  const material = new THREE.MeshStandardMaterial({
    color: barkTint(params),
    map,
    bumpMap,
    bumpScale: softGrain ? 0.035 : 0.1,
    roughness: 0.82,
    metalness: 0,
    vertexColors: true,
  });
  const wind = createBarkWind(params, barkHeight);
  applyBarkWind(material, wind);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'bark';
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return { mesh, material, map, bumpMap, voxelMesh, wind };
}
