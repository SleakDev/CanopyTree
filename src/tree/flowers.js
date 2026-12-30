import * as THREE from 'three';

const TAU = 2 * Math.PI;
const front = new THREE.Vector3(0, 0, 1);
const up = new THREE.Vector3(0, 1, 0);

// One shared bloom, facing local +Z. A fan around each petal's low midrib
// gives the rim a fold that survives even the coarsest mesh setting.
function flowerGeometry(params, loose = false) {
  const { petalCount, petalCup, petalHue, petalSaturation, petalLightness, quality } = params;
  const positions = [];
  const colors = [];
  const indices = [];
  const tint = new THREE.Color();
  const vertex = (x, y, z, color) => {
    colors.push(color.r, color.g, color.b);
    return positions.push(x, y, z) / 3 - 1;
  };
  const segments = 5 + Math.round(quality * 0.05);
  const width = Math.sin(Math.PI / petalCount) * 0.74;
  const petal = (angle, t, lateral) => {
    const x = t * (1 - petalCup * 0.29) - (loose ? 0.52 : 0);
    const y = lateral * width;
    const z = petalCup * t * t + 0.13 * lateral ** 2;
    tint.setHSL((petalHue + 355 + t * 8) / 360, petalSaturation,
      petalLightness - 0.21 * (1 - t) + 0.065 * t, THREE.SRGBColorSpace);
    return vertex(x * Math.cos(angle) - y * Math.sin(angle), y * Math.cos(angle) + x * Math.sin(angle), z, tint);
  };
  for (let i = 0; i < (loose ? 1 : petalCount); i++) {
    const angle = TAU * i / petalCount;
    const mid = petal(angle, 0.55, 0);
    for (let j = 0; j < segments; j++) {
      const a = j * TAU / segments;
      const t = 0.52 + 0.48 * Math.cos(a);
      petal(angle, t, Math.sin(a) * (0.56 + 0.56 * t));
      indices.push(mid, mid + 1 + j, mid + 1 + (j + 1) % segments);
    }
  }
  if (!loose) {
    const top = vertex(0, 0, 0.22, new THREE.Color('#ffea78'));
    const pollen = new THREE.Color('#e18a20');
    for (let i = 0; i < segments; i++) {
      const angle = TAU * i / segments;
      vertex(0.21 * Math.cos(angle), 0.21 * Math.sin(angle), 0.015, pollen);
      indices.push(top, top + i + 1, top + (i + 1) % segments + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function flowerBatch(params, count, uniforms, loose = false) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (params.species === 'fantasy') {
    material.emissive.setRGB(1, 0.68, 0.26).multiplyScalar(params.glow / 36);
  } else if (params.bloomLayout === 'single') material.emissive.setRGB(0.19, 0.083, 0.077);
  material.customProgramCacheKey = () => `flowers:${loose}:${material.vertexColors}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (!material.vertexColors) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '');
    }
    shader.vertexShader = `
      uniform float uTime, uWind, uGust;
      ${shader.vertexShader}
    `.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 origin = instanceMatrix[3].xyz;
      float seed = dot(origin, vec3(1.7, 2.3, 1.1));
      ${loose ? `
        float age = fract(seed * 13.7 + uTime * (0.095 + 0.035 * sin(seed)));
        float roll = seed + uTime * 2.4;
        transformed.xz = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * transformed.xz;
        transformed *= smoothstep(0., 0.08, age) * (1. - smoothstep(0.88, 1., age));
        vec3 drift = vec3((0.22 + uWind * 0.35) * sin(roll * 0.6), -origin.y, 0.25 * cos(roll));
        transformed += inverse(mat3(instanceMatrix)) * drift * age;
      ` : `
        transformed.x += length(position.xy) * (0.05 * uWind + 0.08 * uGust) * sin(seed + uTime * 1.9);
      `}`);
  };
  const mesh = new THREE.InstancedMesh(flowerGeometry(params, loose), material, count);
  mesh.name = loose ? 'FallingPetals' : 'Blossoms';
  mesh.frustumCulled = false;
  return mesh;
}

export function addFlowers(foliage, params, rng) {
  const { blossomDensity, blossomSize, flowerDrop } = params;
  const single = params.bloomLayout === 'single';
  if (!blossomDensity) return;
  const sprays = [];
  let count = 0;
  // Stable per-site streams let the density slider reveal more sprays
  // without moving any existing flowers or consuming leaf randomness.
  for (const [i, anchor] of foliage.anchors.entries()) {
    if (!rng.chance(blossomDensity) || anchor.hidden || (single && anchor.kind === 'tip')) continue;
    const stream = rng.fork(i);
    const hanging = anchor.normal.y < 0.25 ? flowerDrop : 0;
    const length = Math.min(hanging * stream.range(0.65, 1.45), anchor.position.y * 0.8);
    const size = blossomSize * stream.range(0.76, 1.09);
    const number = length > 0 ? Math.min(12, 2 + Math.round(length / size)) : single ? 1 : stream.int(2, 4);
    sprays.push({ anchor, stream, length, size, number });
    count += number;
  }
  if (!count) return;
  const uniforms = { uTime: { value: 0 }, uWind: { value: params.wind }, uGust: { value: 0 } };
  foliage.uniforms.push(uniforms);
  const blooms = flowerBatch(params, count, uniforms);
  const stems = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 1, 3, 1, true),
    new THREE.MeshLambertMaterial({ vertexColors: true }), count,
  );
  stems.name = 'FlowerStems';
  const stemColor = new THREE.Color('#627134');
  const stemGeometry = stems.geometry;
  const stemColors = new THREE.BufferAttribute(new Float32Array(stemGeometry.attributes.position.count * 3), 3);
  for (let i = 0; i < stemColors.count; i++) stemColors.setXYZ(i, stemColor.r, stemColor.g, stemColor.b);
  stemGeometry.setAttribute('color', stemColors);
  const stem = new THREE.Object3D();
  const previous = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const axis = new THREE.Vector3();
  const direction = new THREE.Vector3();
  let index = 0;
  for (const { anchor, stream, length, size, number } of sprays) {
    const { normal, position } = anchor;
    axis.set(Math.abs(normal.y) > 0.9 ? 1 : 0, 1, 0).cross(normal).normalize();
    const phase = stream.range(0, TAU);
    previous.copy(position);
    for (let j = 0; j < number; j++) {
      const t = j / Math.max(1, number - 1);
      axis.applyAxisAngle(normal, j ? 2.4 : phase);
      direction.copy(normal).addScaledVector(axis, j ? 0.81 : 0.16);
      direction.y += params.petalCup * 0.42;
      direction.normalize();
      const rise = single ? (params.species === 'fantasy' ? 0.32 : 0.15) : 0.17;
      dummy.position.copy(position).addScaledVector(normal, params.leafSize * rise + size * (j ? 0.1 : 0.54))
        .addScaledVector(axis, j ? size * (length ? 0.34 : 1.02) : 0);
      dummy.position.y -= length * t;
      dummy.quaternion.setFromUnitVectors(front, direction);
      dummy.rotateZ(stream.range(0, TAU));
      dummy.scale.setScalar(size * (j ? stream.range(0.69, 0.92) - t * 0.13 : 1));
      dummy.updateMatrix();
      // Pendant flowers follow one another. Short sprays branch at the rosette.
      const start = length ? previous : position;
      delta.subVectors(dummy.position, start);
      stem.position.lerpVectors(start, dummy.position, 0.5);
      stem.scale.set(size * 0.046, delta.length(), size * 0.046);
      stem.quaternion.setFromUnitVectors(up, delta.normalize());
      stem.updateMatrix();
      stems.setMatrixAt(index, stem.matrix);
      previous.copy(dummy.position);
      blooms.setMatrixAt(index, dummy.matrix);
      blooms.setColorAt(index++, tint.setScalar(stream.range(0.75, 1.14) * (0.86 + normal.y * 0.19)));
    }
  }
  foliage.blooms = blooms;
  foliage.stems = stems;
  const batches = [blooms, stems];
  const looseCount = Math.round(Math.min(120, count * 0.16) * params.fallingPetals);
  if (looseCount) {
    const loose = flowerBatch(params, looseCount, uniforms, true);
    const fall = rng.fork('fall');
    for (let i = 0; i < looseCount; i++) {
      blooms.getMatrixAt(fall.int(0, count - 1), dummy.matrix);
      dummy.position.setFromMatrixPosition(dummy.matrix);
      dummy.rotation.set(fall.range(-1, 1), fall.range(-1, 1), fall.range(0, TAU));
      dummy.scale.setScalar(blossomSize * fall.range(0.33, 0.59));
      dummy.updateMatrix();
      loose.setMatrixAt(i, dummy.matrix);
    }
    batches.push(loose);
  }
  foliage.flowerBatches = batches;
  for (const mesh of batches) {
    foliage.mesh.add(mesh);
    foliage.vertices += mesh.geometry.attributes.position.count * mesh.count;
    foliage.triangles += mesh.geometry.index.count / 3 * mesh.count;
  }
}
