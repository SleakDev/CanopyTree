import * as THREE from 'three';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const radial = angle => new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
const tint = (hue, light = 0.58) => new THREE.Color().setHSL(hue / 360, 0.88, light, THREE.SRGBColorSpace);

// Sample the same horizontal sections as the trunk, even where the spiral
// doubles back. Short inlaid stems join each diamond to the wood.
function runes(out, p, { trunk }, rng) {
  const curve = new THREE.CatmullRomCurve3(trunk.points, false, 'catmullrom', 0.45);
  const phase = rng.range(1.35, 1.75);
  const color = tint(p.glowHue, 0.78);
  for (let i = 0; i < p.runes; i++) {
    const angle = phase + i * TAU / p.runes;
    const middle = 0.56 + 0.12 * Math.sin(i * 2.4);
    const width = Math.min(p.trunkRadius * 0.073, p.trunkHeight * 0.015);
    const at = (x, y) => {
      const t = middle + y * 0.18;
      const u = t * (trunk.radii.length - 1);
      const r = THREE.MathUtils.lerp(trunk.radii[Math.floor(u)], trunk.radii[Math.ceil(u)], u % 1);
      return curve.getPoint(t).addScaledVector(radial(angle + x * 0.46), r * 1.08 + width * 0.4);
    };
    for (const side of [-1, 1]) {
      const path = [];
      for (let j = -12; j <= 12; j++) path.push(at(side * (1 - Math.abs(j / 12)), j / 12));
      out.stem(path, width * 0.64, color, 1);
    }
    out.stem([curve.getPoint(middle), at(0, 0)], width * 1.7, color);
    for (const y of [-1, 1]) out.stem([curve.getPoint(middle + y * 0.18), at(0, y)], width, color);
  }
}

function crystals(out, p, { crown, roots, cap }, rng) {
  const toes = roots.chains.filter(chain => !chain.secondary && chain.points.length >= 5);
  for (let i = 0; i < p.crystals; i++) {
    const stream = rng.fork(i);
    const base = cap || i % 4 === 0;
    const angle = i * 2.4 + stream.range(-0.4, 0.4);
    const dir = radial(angle);
    // Every fourth cluster belongs to the roots. Advance the crown cursor
    // separately so no lobe is skipped on crowns with a multiple of four lobes.
    const cluster = base ? null : crown.clusters[(i - Math.floor(i / 4) - 1) % crown.clusters.length];
    const toe = toes[(cap ? i : Math.floor(i / 4)) % toes.length];
    const origin = base ? toe?.points.at(-2).clone() ?? dir.clone().multiplyScalar(p.trunkRadius)
      : cluster.center.clone().addScaledVector(up, cluster.radii.y * 0.45)
        .addScaledVector(dir, Math.min(cluster.radii.x, cluster.radii.z) * 0.58);
    if (base) {
      origin.y = 0.004;
      if (cap) origin.addScaledVector(dir, p.trunkRadius * 0.38);
    }
    const height = base ? p.trunkRadius * 1.85 : cluster.radii.y * 1.23 + p.leafSize * 0.75;
    for (let j = -1; j <= 1; j++) {
      const axis = up.clone().addScaledVector(dir, j * 0.46 + (base ? 0.18 : 0.56)).normalize();
      const scale = height * stream.range(0.84, 1.16) * (j ? 0.69 : 1);
      out.lathe(origin, scale, [
        [0, 0, tint(p.canopyHue, 0.26)], [0.14, 0.21, tint(p.canopyHue, 0.47)],
        [0.13, 0.74, tint(p.glowHue, 0.65)], [0, 1, tint(p.glowHue, 0.94)],
      ], 5, new THREE.Quaternion().setFromUnitVectors(up, axis));
    }
  }
}

// The spots share the cap profile, independent of circumferential detail.
function mushroom(make, p, { trunk, crown }, rng) {
  const r = crown.halfW;
  const h = crown.halfH * 2;
  const center = trunk.fork;
  const dome = t => h * (0.12 + 0.88 * Math.cos(t * Math.PI / 2) ** 0.8);
  const sides = 32 + Math.round(p.quality * 0.64);
  const gill = tint(p.glowHue, 0.83);
  make('MushroomCap', out => {
    const profile = [[0, -0.08 * h, gill], [r * 0.42, 0, gill], [r * 0.94, h * 0.09, gill],
      [r, h * 0.12, tint(p.canopyHue, 0.72)]];
    for (let j = 15; j >= 0; j--) {
      const t = j / 16;
      profile.push([r * t, dome(t), tint(p.canopyHue + 18 * t, 0.33 + 0.26 * t)]);
    }
    out.lathe(center, 1, profile, sides);
  }, p.canopyHue, 0.24);
  make('CapSpots', out => {
    for (let i = 0; i < 52; i++) {
      const t = Math.sqrt((i + 0.5) / 52) * 0.93;
      const dir = radial(i * 2.4);
      const site = center.clone().addScaledVector(dir, r * t).addScaledVector(up, dome(t));
      const normal = up.clone().addScaledVector(dir, (dome(t - 0.01) - dome(t + 0.01)) / (0.02 * r)).normalize();
      out.lathe(site, r * rng.range(0.027, 0.087), [
        [0, -0.5, gill], [1, -0.09, gill], [0.87, 0.17, gill], [0, 0.34, '#fffbe8'],
      ], 8 + Math.round(p.quality * 0.08), new THREE.Quaternion().setFromUnitVectors(up, normal));
    }
    for (let i = 0; i < 48; i++) {
      const dir = radial(TAU * i / 48);
      out.stem([center.clone().addScaledVector(up, -h * 0.08), center.clone().addScaledVector(dir, r * 0.42),
        center.clone().addScaledVector(dir, r * 0.94).addScaledVector(up, h * 0.09)], r * 0.014, gill);
    }
  }, p.glowHue, 1);
}

export function fantasyDetails(make, p, skeleton, rng) {
  if (p.fantasyForm === 'grove' && p.pendants && skeleton.branches.length) {
    const stream = rng.fork('pendants');
    const boughs = skeleton.branches.slice().sort((a, b) => b.points.at(-1).x - a.points.at(-1).x);
    make('Pendants', out => {
      for (let i = 0; i < p.pendants; i++) {
        const bough = boughs[Math.floor(i * (boughs.length - 1) / Math.max(1, p.pendants - 1))];
        const start = new THREE.CatmullRomCurve3(bough.points, false, 'catmullrom', 0.4).getPoint(0.85);
        const end = start.clone();
        end.y = Math.min(start.y * 0.83, skeleton.trunk.fork.y * stream.range(0.62, 0.99));
        out.stem([start, end], 0.012, '#82baca');
        out.lathe(end, 0.1, [[0, -1.6, '#cffeff'], [1, 0, '#72d8ef'], [0, 1.25, '#ffffff']], 5);
      }
    }, p.glowHue, 1.3);
  }
  if (skeleton.cap) mushroom(make, p, skeleton, rng.fork('spots'));
  if (p.runes) make('Runes', out => runes(out, p, skeleton, rng.fork('runes')), p.glowHue, 1.65);
  if (p.crystals) make('Crystals', out => crystals(out, p, skeleton, rng.fork('crystals')), p.glowHue, 0.52);
}

export function lightCrown(foliage, p, { crown }, rng, wind) {
  const emission = tint(p.canopyHue).multiplyScalar(p.glow * 0.0016);
  foliage.material?.emissive.copy(emission);
  foliage.core?.material.emissive.copy(emission).multiplyScalar(0.44);
  if (!p.wisps) return;
  // Use the shared clock so stills and thumbnails always see the same phase.
  const positions = [];
  for (let i = 0; i < p.wisps; i++) {
    const angle = rng.range(0, TAU);
    const point = radial(angle).multiplyScalar(crown.halfW * rng.range(0.32, 1.05));
    positions.push(point.x + crown.center.x, rng.range(0.28, crown.crownTop * 0.92), point.z + crown.center.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      time: wind.uTime, color: { value: tint(p.glowHue, 0.76) },
      strength: { value: p.glow / 100 }, pixels: { value: 1 },
    },
    vertexShader: `
      uniform float time;
      uniform float pixels;
      varying float pulse;
      void main() {
        float phase = position.x * 17.0 + position.z * 31.0 + time;
        pulse = 0.65 + 0.35 * sin(phase * 1.7);
        vec3 drift = vec3(sin(phase), cos(phase * 0.6), cos(phase)) * 0.16;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + drift, 1.0);
        gl_PointSize = pixels * (0.32 + 0.34 * pulse) / gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 color;
      uniform float strength;
      varying float pulse;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float halo = pow(max(0.0, 1.0 - 2.0 * d), 3.0);
        gl_FragColor = vec4(color, pulse * min(1.0, 1.6 * strength * halo + 1.0 - smoothstep(0.06, 0.14, d)));
        #include <colorspace_fragment>
      }`,
  });
  foliage.wisps = new THREE.Points(geometry, material);
  const size = new THREE.Vector2();
  foliage.wisps.onBeforeRender = renderer => {
    material.uniforms.pixels.value = renderer.getDrawingBufferSize(size).y;
  };
  foliage.mesh.add(foliage.wisps);
}
