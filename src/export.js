import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const TAU = Math.PI * 2;
const WIND_BONES = 6;
const WIND_LOOP_SECONDS = 12;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Convert thousands of leaf instances from every shape variant into one static
 * geometry so the GLB opens correctly in Blender, Unity, and other glTF viewers.
 */
function bakeLeafMeshes(meshes) {
  const pairs = meshes.map((mesh) => ({ geometry: mesh.geometry, mesh }));
  let totalVertices = 0;
  let totalIndices = 0;
  for (const { geometry, mesh } of pairs) {
    const baseVertexCount = geometry.getAttribute('position').count;
    const baseIndexCount = geometry.index ? geometry.index.count : baseVertexCount;
    totalVertices += baseVertexCount * mesh.count;
    totalIndices += baseIndexCount * mesh.count;
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);
  const colors = new Float32Array(totalVertices * 3);
  const indices = new Uint32Array(totalIndices);

  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const vector = new THREE.Vector3();
  const instanceColor = new THREE.Color();
  const vertexColor = new THREE.Color();
  const white = new THREE.Color(1, 1, 1);
  let vertexOffset = 0;
  let indexOffset = 0;

  for (const { geometry, mesh } of pairs) {
    const sourcePosition = geometry.getAttribute('position');
    const sourceNormal = geometry.getAttribute('normal');
    const sourceUv = geometry.getAttribute('uv');
    const sourceColor = geometry.getAttribute('color');
    const sourceIndex = geometry.index;
    const baseVertexCount = sourcePosition.count;

    for (let instance = 0; instance < mesh.count; instance++) {
      mesh.getMatrixAt(instance, matrix);
      normalMatrix.getNormalMatrix(matrix);
      if (mesh.instanceColor) {
        instanceColor.fromBufferAttribute(mesh.instanceColor, instance);
      } else {
        instanceColor.copy(white);
      }

      for (let i = 0; i < baseVertexCount; i++) {
        const p = vertexOffset + i;
        vector.fromBufferAttribute(sourcePosition, i).applyMatrix4(matrix);
        positions[p * 3] = vector.x;
        positions[p * 3 + 1] = vector.y;
        positions[p * 3 + 2] = vector.z;

        vector.fromBufferAttribute(sourceNormal, i).applyMatrix3(normalMatrix).normalize();
        normals[p * 3] = vector.x;
        normals[p * 3 + 1] = vector.y;
        normals[p * 3 + 2] = vector.z;

        if (sourceUv) {
          uvs[p * 2] = sourceUv.getX(i);
          uvs[p * 2 + 1] = sourceUv.getY(i);
        }

        if (sourceColor) {
          vertexColor.fromBufferAttribute(sourceColor, i).multiply(instanceColor);
          colors[p * 3] = vertexColor.r;
          colors[p * 3 + 1] = vertexColor.g;
          colors[p * 3 + 2] = vertexColor.b;
        } else {
          colors[p * 3] = instanceColor.r;
          colors[p * 3 + 1] = instanceColor.g;
          colors[p * 3 + 2] = instanceColor.b;
        }
      }

      if (sourceIndex) {
        for (let i = 0; i < sourceIndex.count; i++) {
          indices[indexOffset + i] = sourceIndex.getX(i) + vertexOffset;
        }
        indexOffset += sourceIndex.count;
      } else {
        for (let i = 0; i < baseVertexCount; i++) {
          indices[indexOffset + i] = i + vertexOffset;
        }
        indexOffset += baseVertexCount;
      }
      vertexOffset += baseVertexCount;
    }
  }

  const baked = new THREE.BufferGeometry();
  baked.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  baked.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  baked.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  baked.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  baked.setIndex(new THREE.BufferAttribute(indices, 1));
  baked.computeBoundingSphere();
  baked.computeBoundingBox();
  return baked;
}

function barkHeight(tree) {
  const geometry = tree.bark.mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return Math.max(1, geometry.boundingBox.max.y);
}

/**
 * The exported wind rig is a plain bone chain up the trunk. Only the joints
 * above the root are animated, so the base stays planted, and glTF skinning is
 * the only compact way to carry vertex motion inside a GLB -- baking a morph
 * target per frame for this many leaf vertices would be tens of megabytes.
 */
function createWindBones(height) {
  const segment = height / WIND_BONES;
  const bones = [];
  let parent = null;
  for (let i = 0; i < WIND_BONES; i++) {
    const bone = new THREE.Bone();
    bone.name = `WindBone_${i}`;
    bone.position.set(0, i === 0 ? 0 : segment, 0);
    if (parent) parent.add(bone);
    bones.push(bone);
    parent = bone;
  }
  return bones;
}

/** Two influences per vertex, blended across the nearest joints. */
function applySkinWeights(geometry, height) {
  const position = geometry.getAttribute('position');
  const segment = height / WIND_BONES;
  const count = position.count;
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const t = clamp(position.getY(i) / segment, 0, WIND_BONES - 1);
    const lower = Math.min(WIND_BONES - 2, Math.floor(t));
    const blend = t - lower;
    const offset = i * 4;
    skinIndex[offset] = lower;
    skinIndex[offset + 1] = lower + 1;
    skinWeight[offset] = 1 - blend;
    skinWeight[offset + 1] = blend;
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
}

/**
 * Seamless loop: every harmonic completes a whole number of cycles inside the
 * clip, so the last key matches the first and viewers can loop without a pop.
 */
function createWindClip(bones, wind, height) {
  const strength = clamp(wind, 0, 1);
  const steps = 48;
  const times = new Array(steps + 1);
  for (let i = 0; i <= steps; i++) times[i] = (i / steps) * WIND_LOOP_SECONDS;

  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const tracks = [];

  for (let i = 1; i < bones.length; i++) {
    // Higher joints bend more, so the crown moves and the trunk barely does.
    // The amplitude follows tree height so a bonsai and a tall tree sway at the
    // same visual scale, matching the studio shader.
    const falloff = Math.pow(i / (bones.length - 1), 1.6);
    const amplitude = 0.0017 * height * strength * falloff;
    const phase = i * 1.17;
    const values = new Float32Array((steps + 1) * 4);

    for (let step = 0; step <= steps; step++) {
      const theta = (TAU * times[step]) / WIND_LOOP_SECONDS;
      const pitch = amplitude * (Math.sin(theta + phase) * 0.72 + Math.sin(theta * 2 + phase * 0.6) * 0.28);
      const roll = amplitude * 0.62 * (Math.cos(theta + phase * 0.8) + Math.cos(theta * 3 + phase) * 0.22);
      euler.set(pitch, 0, roll);
      quaternion.setFromEuler(euler);
      const offset = step * 4;
      values[offset] = quaternion.x;
      values[offset + 1] = quaternion.y;
      values[offset + 2] = quaternion.z;
      values[offset + 3] = quaternion.w;
    }

    tracks.push(new THREE.QuaternionKeyframeTrack(`${bones[i].name}.quaternion`, times, Array.from(values)));
  }

  return new THREE.AnimationClip('Wind', WIND_LOOP_SECONDS, tracks);
}

export async function exportTreeGLB(tree, options = {}) {
  if (!tree) throw new Error('There is no tree to export');

  const wind = clamp(Number(options.wind) || 0, 0, 1);
  const animated = Boolean(options.animated) && wind > 0;

  const group = new THREE.Group();
  group.name = 'CanopyTree';

  // Preview modes mutate the live materials in place. Restore the authored
  // color and maps on the clones so a GLB never bakes gray or wireframe.
  const authoredFor = (material) =>
    tree.viewOriginals?.find((record) => record.material === material) ?? null;
  const restoreAuthored = (material, original) => {
    if (!original) return;
    material.color.copy(original.color);
    material.map = original.map;
    if ('bumpMap' in material) material.bumpMap = original.bumpMap;
    if ('normalMap' in material) material.normalMap = original.normalMap;
    material.vertexColors = Boolean(original.vertexColors);
    material.wireframe = false;
    material.needsUpdate = true;
  };

  let height = 0;
  let bones = null;
  let skeleton = null;
  let clip = null;
  if (animated) {
    height = barkHeight(tree);
    bones = createWindBones(height);
    group.add(bones[0]);
    group.updateMatrixWorld(true);
    skeleton = new THREE.Skeleton(bones);
    clip = createWindClip(bones, wind, height);
  }

  const cloned = [];
  const skinned = [];

  const barkMaterial = tree.bark.material.clone();
  barkMaterial.name = 'Bark';
  restoreAuthored(barkMaterial, authoredFor(tree.bark.material));
  // Always clone the wood: the studio's `bend` attribute is shader-only, and a
  // static GLB should not carry it either. The animated path adds skin weights.
  const barkGeometry = tree.bark.mesh.geometry.clone();
  barkGeometry.deleteAttribute('bend');
  cloned.push(barkGeometry);
  if (animated) applySkinWeights(barkGeometry, height);
  const barkMesh = animated
    ? new THREE.SkinnedMesh(barkGeometry, barkMaterial)
    : new THREE.Mesh(barkGeometry, barkMaterial);
  barkMesh.name = 'TrunkAndBranches';
  group.add(barkMesh);
  if (animated) skinned.push(barkMesh);

  const instancedLeaves = Array.isArray(tree.foliage.meshes) && tree.foliage.meshes.length > 0;
  const leafGeometry = instancedLeaves
    ? bakeLeafMeshes(tree.foliage.meshes)
    : tree.foliage.geometry.clone();
  if (!instancedLeaves) leafGeometry.deleteAttribute('bend');
  if (animated) applySkinWeights(leafGeometry, height);
  let leafMaterial;
  if (instancedLeaves) {
    leafMaterial = new THREE.MeshStandardMaterial({
      name: 'Leaves',
      map: tree.foliage.texture,
      alphaTest: 0.45,
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.58,
      metalness: 0,
    });
  } else {
    leafMaterial = new THREE.MeshStandardMaterial({
      name: 'Fronds',
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0,
      emissive: new THREE.Color('#2a4f1a'),
      emissiveIntensity: 0.45,
    });
  }
  const leafMesh = animated
    ? new THREE.SkinnedMesh(leafGeometry, leafMaterial)
    : new THREE.Mesh(leafGeometry, leafMaterial);
  leafMesh.name = 'Foliage';
  group.add(leafMesh);
  if (animated) skinned.push(leafMesh);

  let coreMaterial = null;
  let coreGeometry = null;
  if (tree.foliage.core) {
    coreMaterial = tree.foliage.core.material.clone();
    coreMaterial.name = 'CanopyCore';
    restoreAuthored(coreMaterial, authoredFor(tree.foliage.core.material));
    coreGeometry = animated ? tree.foliage.core.mesh.geometry.clone() : tree.foliage.core.mesh.geometry;
    if (animated) {
      applySkinWeights(coreGeometry, height);
      cloned.push(coreGeometry);
    }
    const coreMesh = animated
      ? new THREE.SkinnedMesh(coreGeometry, coreMaterial)
      : new THREE.Mesh(coreGeometry, coreMaterial);
    coreMesh.name = 'CanopyCore';
    group.add(coreMesh);
    if (animated) skinned.push(coreMesh);
  }

  let coconutMaterial = null;
  if (tree.foliage.coconuts) {
    const coconutGeometry = tree.foliage.coconuts.geometry.clone();
    coconutGeometry.deleteAttribute('bend');
    if (animated) applySkinWeights(coconutGeometry, height);
    cloned.push(coconutGeometry);
    coconutMaterial = new THREE.MeshStandardMaterial({
      name: 'Coconuts',
      vertexColors: true,
      roughness: 0.88,
      metalness: 0,
      emissive: new THREE.Color('#3a2412'),
      emissiveIntensity: 0.26,
    });
    const coconutMesh = animated
      ? new THREE.SkinnedMesh(coconutGeometry, coconutMaterial)
      : new THREE.Mesh(coconutGeometry, coconutMaterial);
    coconutMesh.name = 'Coconuts';
    group.add(coconutMesh);
    if (animated) skinned.push(coconutMesh);
  }

  if (animated) {
    group.updateMatrixWorld(true);
    for (const mesh of skinned) mesh.bind(skeleton);
    group.userData.wind = { loopSeconds: WIND_LOOP_SECONDS, strength: wind, bones: WIND_BONES };
  }

  group.userData.canopyTree = {
    generatedWith: 'CanopyTree studio',
    leaves: tree.stats.leaves,
    rosettes: tree.stats.rosettes,
  };

  try {
    const exporter = new GLTFExporter();
    const result = await exporter.parseAsync(group, {
      binary: true,
      onlyVisible: true,
      trs: false,
      animations: animated && clip ? [clip] : [],
    });
    return new Blob([result], { type: 'model/gltf-binary' });
  } finally {
    leafGeometry.dispose();
    leafMaterial.dispose();
    coreMaterial?.dispose();
    coconutMaterial?.dispose();
    barkMaterial.dispose();
    for (const geometry of cloned) geometry.dispose();
  }
}
