// This also expands the old all-in-one switch on imported recipes. Only
// individual modifier values enter the generator or newly saved looks.
export function studyModifiers(p) {
  const values = { fitView: 'wide', groundLayout: 'compact' };
  const family = p.species;
  if (['broadleaf', 'savanna', 'tropical', 'flowering', 'willow', 'mangrove', 'fantasy'].includes(family)) {
    values.rootDrop = 'short';
  }
  if (['broadleaf', 'savanna', 'tropical', 'bonsai', 'fruit', 'flowering'].includes(family)) {
    values.bloomLayout = 'single';
  }
  if (['savanna', 'tropical', 'mangrove', 'baobab', 'bonsai'].includes(family)) values.leafLayout = 'layers';
  if (['flowering', 'fruit', 'fantasy'].includes(family)) {
    values.trunkWave = 100;
    values.crownLayout = 'rings';
  }
  if (family === 'mangrove' || family === 'fantasy') values.woodPalette = 'brown';
  if (family === 'tropical' || family === 'mangrove') {
    values.crownLift = 16;
    if (!p.leafMix && p.leafShape === 'oval') values.leafShape = 'split';
  }
  if (family === 'willow' || family === 'fantasy') {
    values.domeLayout = 'open';
    values.strandProfile = 'pointed';
  }
  if (family === 'fantasy') {
    values.mushroomPalette = 'pastel';
    values.canopyGradient = 'horizontal';
    values.glowFlowers = 19;
    if (p.fantasyForm === 'grove') {
      values.pendants = p.hangingRoots;
      values.hangingRoots = 0;
    }
  }
  const byFamily = {
    conifer: { tierSpacing: 'even', needleProfile: 'tapered' },
    palm: { frondSpacing: 'even' },
    deadwood: { twigProfile: 'stout' },
    bamboo: { caneUniformity: 100, bladeWidth: 71 },
    baobab: { branchGirth: 71 },
    bonsai: { bendFrequency: 151, padWidth: 117, potShape: 'tray' },
    fruit: { fruitPlacement: 'nestled', fallenFruit: Math.min(3, Math.floor(p.fruits / 12)) },
    cactus: { armLayout: 'paired' },
  };
  return { ...values, ...byFamily[family] };
}

// Illustrated presets share the family generators. Each study starts
// from a named recipe, with its own editable, serializable overrides.
const garden = {
  lean: 0.1, crownSkew: 0, leafAlignment: 0.75, leafCurl: 0.32, leafFold: 0.5,
  leafHue: 0.22, leafSaturation: 0.72, leafContrast: 0.54, barkTone: 0.38,
};
const fans = {
  ...garden, puffs: 12, layerSpread: 58, leafSize: 1.26, leafDensity: 1.16,
  leafHue: 0.34, leafFold: 0.91, leafDroop: 0.49, leafMix: 0, leafGradient: 14, leafSaturation: 0.57,
  crownWidth: 7.55, crownHeight: 3.65, scallop: 0.26, hangingRoots: 3, moss: 0.09,
};
const magic = {
  ...garden, trunkHeight: 2.85, trunkRadius: 0.52, spiral: -30, runes: 0, crystals: 0, limbs: 5,
  wisps: 20, glow: 44, glowHue: 45, canopyHue: 227, clusterColor: 54, leafShape: 'oval',
  leafSaturation: 0.41, leafSize: 1.22, leafDensity: 0.71, crownWidth: 6.15, crownHeight: 4.45,
  leafAlignment: 0.32, tipDensity: 0, leafDroop: 0.35, leafGradient: 0, puffs: 10, branchLevels: 3,
  mushrooms: 5, rootLength: 142, knots: 1, hangingRoots: 6,
};

export const studies = [
  ['broadleaf', 'Honey Oak', 'reference', { lean: 0.03, trunkHeight: 3.35, leafHue: 0.16 }],
  ['conifer', 'Forest Steeple', 'silver-spruce', {
    trunkRadius: 0.33, rootFlare: 1.23, lean: 0.02, leafHue: 0.21, leafSaturation: 0.84,
    branchLevels: 3, crownWidth: 5.05, rosetteLeaves: 5, gnarl: 0.17, leafDensity: 0.78, leafSize: 1.03,
  }],
  ['willow', 'Silk Falls', 'weeping-willow', {
    trunkHeight: 3.65, trunkRadius: 0.61, crownHeight: 4.15, leafSaturation: 0.76, leafDensity: 1.46, leafSize: 0.85,
    crownWidth: 7.85, puffs: 5, droop: 0.78, barkRidge: 0.91,
  }],
  ['deadwood', 'Antler Oak', 'haunted-oak', {
    lean: 0.06, trunkRadius: 0.46, trunkHeight: 3.15, hollow: 0.12, moss: 0, bleach: 0.21,
    limbs: 5, branchLevels: 3, breakage: 0, gnarl: 0.52, rootLength: 113, rootTwist: 19, taper: 0.63,
    rootFlare: 1.34, rootThickness: 115, buttressHeight: 67, barkTone: 0.52, crownWidth: 7.35,
  }],
  ['flowering', 'Peach Blush', 'japanese-sakura', {
    ...garden, trunkHeight: 2.3, trunkRadius: 0.48, crownWidth: 6.1, crownHeight: 4.25, tipDensity: 0,
    blossomDensity: 0.82, blossomSize: 0.3, petalHue: 349, petalLightness: 0.86, petalCup: 0.55,
    leafSize: 1.04, leafDensity: 0.94, knots: 1, rootLength: 136, rootTwist: 25, fallingPetals: 0.12,
  }],
  ['tropical', 'Split Fans', 'rainforest-giant', {
    ...fans, trunkRadius: 0.56, trunkHeight: 3.05, rootLength: 145, buttressHeight: 42, vines: 1, hangingRoots: 4,
  }],
  ['bamboo', 'Olive Spray', 'jade-bamboo', {
    caneCount: 9, caneDiameter: 27, caneSpacing: 12, caneHue: 77, spread: 0.94, leafDroop: 0.84,
    sprayStart: 41, leafHue: 0.25, leafSize: 1.53, leafDensity: 1.45, leafSaturation: 0.56, caneFan: 93,
  }],
  ['baobab', 'Leaf Platters', 'african-baobab', {
    ...garden, trunkHeight: 4, trunkRadius: 0.61, taper: 0.79, rootLength: 105, rootThickness: 65, buttressHeight: 76,
    seedPods: 0, knots: 0, branchLevels: 2, leafCover: 100, crownWidth: 6.25, crownHeight: 3.35,
    gnarl: 0.38, leafSize: 1.29, leafDensity: 1.18, trunkSwell: 84, barkRidge: 0.43, barkTone: 0.55, spread: 1.13,
  }],
  ['bonsai', 'Jade Steps', 'cloud-juniper', {
    ...garden, trunkHeight: 4.3, trunkRadius: 0.32, trunkBend: 45, puffs: 7, limbs: 4,
    crownWidth: 5.5, padDepth: 66, leafSize: 1.19, leafDensity: 1.16, potHue: 200, potDepth: 52,
    rootLength: 132, moss: 0.33, lean: 0, knots: 0,
  }],
  ['mangrove', 'Woven Arches', 'red-mangrove', {
    ...fans, trunkHeight: 3.6, trunkRadius: 0.53, rootLobes: 10, secondaryRoots: 12,
    stiltHeight: 42, rootLength: 112, rootThickness: 81, propagules: 0, rootTwist: 4, rootArch: 34,
  }],
  ['fruit', 'Ruby Fall', 'orchard-apple', {
    ...garden, trunkHeight: 2.5, trunkRadius: 0.46, crownHeight: 4.15, crownWidth: 6.1, leafSize: 0.96, tipDensity: 0,
    leafMix: 0, leafShape: 'oval', leafDensity: 0.96, fruits: 50, fruitSize: 20, stemLength: 23, fruitCluster: 1,
    moss: 0, rootLength: 145, leafHue: 0.11,
  }],
  ['cactus', 'Gold Tips', 'saguaro', {
    trunkRadius: 0.4, cactusHue: 99, ribCount: 9, ribDepth: 67, spread: 0.83, lean: 0,
    spineDensity: 72, spineLength: 8, cactusBlooms: 2, petalHue: 51, cactusBloomSize: 14,
  }],
  ['dusk', 'Indigo Bells', 'crystal-bloom', magic],
  ['tide', 'Lagoon Lights', 'spirit-tree', {
    ...magic, fantasyForm: 'grove', canopyHue: 193, glowHue: 167, leafSaturation: 0.62, spiral: 30,
    crownWidth: 7.5, crownHeight: 3.55, clusterColor: 26, hangingRoots: 9, puffs: 10, glow: 61,
  }],
];
