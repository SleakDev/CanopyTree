import { sanitizeSeed } from './rng.js';

/**
 * Every visible and structural property of a tree lives here.
 * Keeping the tree a plain data object makes presets, URLs and thumbnails easy.
 */
export const DEFAULTS = {
  seed: 'amber-cedar-4821',
  species: 'broadleaf',

  // Trunk
  trunkHeight: 3.2,
  trunkRadius: 0.48,
  taper: 0.6,
  lean: 0.3,
  rootFlare: 1.35,
  rootLobes: 5,
  barkRidge: 0.95,
  barkTone: 0.5,
  hollow: 0,
  moss: 0,
  bleach: 0,
  fallAngle: 0,
  breakage: 0,
  budCover: 0,

  // Branches
  limbs: 3,
  branchLevels: 4,
  spread: 0.95,
  upBias: 0.5,
  droop: 0.3,
  gnarl: 0.4,

  // Voxelization
  voxelize: false,
  voxelDepth: 2,
  voxelResolution: 192,
  voxelMeshDetail: 1.0,
  voxelPreview: false,

  // Crown
  crownWidth: 6.4,
  crownHeight: 4.6,
  crownSkew: 0.08,
  puffs: 12,
  scallop: 0.7,
  leafDensity: 0.88,
  frondCount: 9,
  palmCoconuts: true,
  blossomDensity: 0.65,
  blossomSize: 0.18,
  petalCount: 5,
  petalCup: 0.3,
  flowerDrop: 0,
  fallingPetals: 0.25,
  petalHue: 342,
  petalSaturation: 0.8,
  petalLightness: 0.81,

  // Leaves
  leafSize: 1.22,
  rosetteLeaves: 8,
  leafDroop: 0.34,
  leafCurl: 0.3,
  leafFold: 0.0,
  leafAlignment: 0.0,
  leafGravity: 0.0,
  leafDroopApply: 100,
  leafCurlApply: 100,
  leafFoldApply: 100,
  leafAlignmentApply: 100,
  leafGravityApply: 100,
  leafHue: 0.0,
  leafSaturation: 0.92,
  leafContrast: 0.72,

  // Scene
  season: 'original',
  seasonProgress: 100,
  snowCover: 75,
  wind: 0.2,
  sunAzimuth: 325,
  sunElevation: 52,
  sunIntensity: 2.3,
  backdrop: 'studio',
  groundProps: true,
  quality: 100,
};

/**
 * Structural tree families. Each one drives a different skeleton and foliage
 * builder, so this is more than a preset group: switching a species rebuilds
 * the plant, then the Looks rail filters to its own presets.
 */
export const SPECIES = [
  {
    id: 'broadleaf',
    label: 'Broadleaf',
    blurb: 'A forking trunk under rounded leaf masses.',
  },
  {
    id: 'conifer',
    label: 'Conifer',
    blurb: 'A straight leader hung with whorls of needles.',
  },
  {
    id: 'willow',
    label: 'Willow',
    blurb: 'Broad weeping domes hung with long curtains of leaves.',
  },
  {
    id: 'palm',
    label: 'Palm',
    blurb: 'A curved, ringed trunk with broad arching fronds.',
  },
  {
    id: 'savanna',
    label: 'Savanna',
    blurb: 'Angled trunks and open forks beneath flat umbrellas of leaves.',
  },
  {
    id: 'deadwood',
    label: 'Deadwood',
    blurb: 'Weathered trunks, exposed roots and splintered limbs.',
  },
  {
    id: 'flowering',
    label: 'Flowering',
    blurb: 'Sculpted blossoms and cascading sprays over a leafy crown.',
  },
];

export const PARAM_META = {
  species: {
    label: 'Species',
    type: 'options',
    options: SPECIES.map((species) => ({ value: species.id, label: species.label })),
  },
  trunkHeight: { label: 'Trunk height', min: 1.35, max: 4.6, step: 0.05, decimals: 2, unit: 'm', hint: 'Height of the trunk before it meets the crown.' },
  trunkRadius: { label: 'Trunk girth', min: 0.16, max: 0.78, step: 0.01, decimals: 2, unit: 'm', hint: 'Radius of the trunk at the base.' },
  taper: { label: 'Taper', min: 0.32, max: 0.88, step: 0.01, decimals: 2, hint: 'How much slimmer the trunk gets near the fork.' },
  lean: { label: 'Lean', min: -1, max: 1, step: 0.01, decimals: 2, hint: 'Sideways lean of the trunk and crown.' },
  rootFlare: { label: 'Root flare', min: 0, max: 2, step: 0.01, decimals: 2, hint: 'Size of the buttress roots at the base.' },
  rootLobes: { label: 'Root lobes', min: 3, max: 8, step: 1, decimals: 0, hint: 'Number of root feet around the trunk.' },
  barkRidge: { label: 'Bark relief', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Depth of the carved bark ridges.' },
  barkTone: { label: 'Bark tone', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Warmth and darkness of the bark.' },
  hollow: { label: 'Trunk hollow', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Depth of the recessed knot in the trunk.' },
  moss: { label: 'Moss', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Green patches on exposed roots and low branches.' },
  bleach: { label: 'Sun bleaching', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Fade the warm wood toward pale, weathered gray.' },
  fallAngle: { label: 'Fall angle', min: 0, max: 90, step: 1, decimals: 0, unit: '°', hint: 'Lower the leader toward the ground and lift surviving side shoots.' },
  breakage: { label: 'Breakage', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Shorten more limbs and leave jagged ends.' },
  budCover: { label: 'Leaf buds', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Fraction of intact twig tips carrying leaves. Zero leaves the tree bare.' },

  limbs: { label: 'Main limbs', min: 2, max: 5, step: 1, decimals: 0, hint: 'Number of large branches leaving the trunk.' },
  branchLevels: { label: 'Branch depth', min: 2, max: 5, step: 1, decimals: 0, hint: 'Recursion levels used to build the branch structure.' },
  spread: { label: 'Spread', min: 0.5, max: 1.5, step: 0.01, decimals: 2, hint: 'How widely child branches fan out.' },
  upBias: { label: 'Upward bias', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Tendency for branches to grow upward.' },
  droop: { label: 'Droop', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Gravity pulling the branch tips down.' },
  gnarl: { label: 'Gnarl', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Organic wobble and crookedness in the branches.' },

  voxelize: { label: 'Voxelize wood', type: 'toggle', hint: 'Rebuild the trunk and branches as one voxelized solid so every join is seamless.' },
  voxelDepth: { label: 'Voxelize depth', min: 0, max: 5, step: 1, decimals: 0, hint: 'How many branch levels get voxelized. Deeper twigs stay as smooth tubes.' },
  voxelResolution: { label: 'Voxel resolution', min: 48, max: 256, step: 8, decimals: 0, hint: 'Grid resolution of the voxel pass. Higher captures more bark and root detail, but takes longer.' },
  voxelMeshDetail: { label: 'Mesh resolution', min: 0.05, max: 1, step: 0.01, decimals: 2, hint: 'Density of the remeshed surface, independent of the voxel grid. 1.0 keeps the full remesh; go as low as 0.05 for a very light, strongly decimated asset.' },
  voxelPreview: { label: 'Show voxel grid', type: 'toggle', hint: 'Preview the raw voxel shell of the voxelized core. Deeper branch levels stay as tubes and are not shown in this inspection view.' },

  crownWidth: { label: 'Crown width', min: 3.2, max: 9, step: 0.05, decimals: 2, unit: 'm', hint: 'Overall width of the leafy crown.' },
  crownHeight: { label: 'Crown height', min: 2.2, max: 6.8, step: 0.05, decimals: 2, unit: 'm', hint: 'Overall height of the leafy crown.' },
  crownSkew: { label: 'Asymmetry', min: -1, max: 1, step: 0.01, decimals: 2, hint: 'Push the crown to one side.' },
  puffs: { label: 'Leaf masses', min: 5, max: 12, step: 1, decimals: 0, hint: 'Number of rounded clusters forming the crown.' },
  scallop: { label: 'Scallop', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Lumpiness of the crown silhouette.' },
  leafDensity: { label: 'Leaf density', min: 0.35, max: 1.8, step: 0.01, decimals: 2, hint: 'Number of leaf rosettes across the crown.' },
  frondCount: { label: 'Frond count', min: 5, max: 14, step: 1, decimals: 0, hint: 'Number of arching blades in the palm crown.' },
  palmCoconuts: { label: 'Coconuts', type: 'toggle', hint: 'Hang a cluster of faceted coconuts under the palm crown.' },
  blossomDensity: { label: 'Blossom density', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Share of leaf rosettes bearing flower clusters.' },
  blossomSize: { label: 'Blossom radius', min: 0.07, max: 0.35, step: 0.01, decimals: 2, unit: 'm', hint: 'Radius of the largest flower in each spray.' },
  petalCount: { label: 'Petals per flower', min: 4, max: 9, step: 1, decimals: 0, hint: 'Number of petals around each golden center.' },
  petalCup: { label: 'Petal cup', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Lift petals into a deeper cup.' },
  flowerDrop: { label: 'Hanging sprays', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Lengthen lower clusters into trailing chains of flowers.' },
  fallingPetals: { label: 'Falling petals', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Petals drifting below the crown in the studio and PNG. Excluded from GLB.' },
  petalHue: { label: 'Petal hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Petal color around the color wheel, independent of leaves.' },
  petalSaturation: { label: 'Petal saturation', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Reduce for softer, neutral flowers.' },
  petalLightness: { label: 'Petal lightness', min: 0.35, max: 1, step: 0.01, decimals: 2, hint: 'Raise for pale blossoms or lower for deeper colors.' },

  leafSize: { label: 'Leaf size', min: 0.55, max: 1.6, step: 0.01, decimals: 2, hint: 'Size of individual blades.' },
  rosetteLeaves: { label: 'Leaves per rosette', min: 5, max: 12, step: 1, decimals: 0, hint: 'Leaves in each star-shaped cluster.' },
  leafDroop: { label: 'Leaf droop', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'How much leaf tips point downward.' },
  leafCurl: { label: 'Leaf curl', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Cup and curl along each leaf.' },
  leafFold: { label: 'Leaf fold', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Fold each blade from its pinned base so the stem stays attached to the branch while the tip angles back.' },
  leafAlignment: { label: 'Leaf alignment', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'How closely leaves follow one smooth canopy shell. Low values let each clump fan out on its own; high values comb the whole crown into a tidy outer surface.' },
  leafGravity: { label: 'Leaf gravity', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'How strongly leaf tips sag toward the ground. Each blade stays attached at its base while its tip sinks under its own weight.' },
  leafDroopApply: { label: 'Droop coverage', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Share of leaves that receive the droop. The rest keep their natural angle.' },
  leafCurlApply: { label: 'Curl coverage', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Share of leaves that receive the curl. The rest stay flatter.' },
  leafFoldApply: { label: 'Fold coverage', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Share of leaves that receive the fold. The rest keep a straight blade.' },
  leafAlignmentApply: { label: 'Alignment coverage', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Share of leaves combed into the smooth canopy shell. The rest keep their own clump angle.' },
  leafGravityApply: { label: 'Gravity coverage', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Share of leaves that sag under gravity. The rest stay lifted.' },
  leafHue: { label: 'Leaf hue', min: -2, max: 1, step: 0.01, decimals: 2, hint: 'Shift leaf color from blossom pinks through lime green toward deep green or autumn copper.' },
  leafSaturation: { label: 'Saturation', min: 0.4, max: 1.4, step: 0.01, decimals: 2, hint: 'Color richness of the foliage.' },
  leafContrast: { label: 'Light contrast', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Difference between sunlit and shaded leaves.' },

  season: {
    label: 'Season', type: 'options', hint: 'Original restores the authored foliage and flowers.',
    options: [
      { value: 'original', label: 'Original', swatch: 'linear-gradient(135deg, #a3bb68 50%, #637d43 50%)' },
      { value: 'spring', label: 'Spring', swatch: '#b8d969' },
      { value: 'summer', label: 'Summer', swatch: '#408448' },
      { value: 'autumn', label: 'Autumn', swatch: '#da702f' },
      { value: 'winter', label: 'Winter', swatch: '#cfe4f6' },
      { value: 'dry', label: 'Dry', swatch: '#c29b56' },
    ],
  },
  seasonProgress: {
    label: 'Season progress', min: 0, max: 100, step: 1, decimals: 0, unit: '%',
    hint: 'Blend from the original tree to the selected season without moving the branches.',
  },
  snowCover: {
    label: 'Snow cover', min: 0, max: 100, step: 1, decimals: 0, unit: '%',
    hint: 'Set how much snow settles on the canopy and upward-facing wood.',
  },
  wind: { label: 'Wind', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Idle movement of the leaves.' },
  sunAzimuth: { label: 'Sun direction', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Horizontal angle of the key light.' },
  sunElevation: { label: 'Sun height', min: 12, max: 82, step: 1, decimals: 0, unit: '°', hint: 'Vertical angle of the key light.' },
  sunIntensity: { label: 'Sun intensity', min: 0.8, max: 4, step: 0.05, decimals: 2, hint: 'Brightness of the main studio light.' },
  backdrop: {
    label: 'Backdrop',
    type: 'options',
    options: [
      { value: 'studio', label: 'Studio', swatch: '#e9e8e4', swatchDark: '#272b24' },
      { value: 'warm', label: 'Warm', swatch: '#ede4d4', swatchDark: '#2b241c' },
      { value: 'charcoal', label: 'Charcoal', swatch: '#33372f', swatchDark: '#33372f' },
    ],
  },
  quality: {
    label: 'Mesh quality', min: 0, max: 100, step: 5, decimals: 0, unit: '%',
    hint: 'Adjust triangles in leaves, trunk and branches without changing the leaf count.',
  },
  groundProps: {
    label: 'Ground details',
    type: 'toggle',
    hint: 'Show grass tufts and a few stones around the base so the tree reads at the right scale. Turn off for the plain studio stage.',
  },
};

export const PARAM_GROUPS = [
  {
    id: 'trunk',
    randomizable: true,
    label: 'Trunk',
    controls: ['trunkHeight', 'trunkRadius', 'taper', 'lean', 'rootFlare', 'rootLobes', 'barkRidge', 'barkTone'],
    deadwoodExtra: ['hollow', 'moss', 'bleach', 'fallAngle'],
  },
  {
    id: 'limbs',
    randomizable: true,
    label: 'Limbs',
    controls: ['limbs', 'branchLevels', 'spread', 'upBias', 'droop', 'gnarl'],
    deadwoodExtra: ['breakage'],
    palmControls: [],
  },
  {
    id: 'crown',
    randomizable: true,
    label: 'Crown',
    floweringExtra: ['blossomDensity', 'blossomSize', 'petalCount', 'petalCup', 'flowerDrop', 'fallingPetals'],
    controls: ['crownWidth', 'crownHeight', 'crownSkew', 'puffs', 'scallop'],
    deadwoodControls: ['crownWidth', 'crownHeight', 'crownSkew'],
    palmControls: ['crownWidth', 'crownHeight', 'crownSkew', 'scallop', 'frondCount', 'palmCoconuts'],
  },
  {
    id: 'leaves',
    randomizable: true,
    label: 'Leaves',
    floweringExtra: ['petalHue', 'petalSaturation', 'petalLightness'],
    deadwoodControls: ['budCover', 'leafSize', 'rosetteLeaves', 'leafDroop', 'leafCurl', 'leafFold', 'leafGravity', 'leafHue', 'leafSaturation', 'leafContrast'],
    controls: [
      'leafDensity',
      'leafSize',
      'rosetteLeaves',
      'leafDroop',
      'leafDroopApply',
      'leafCurl',
      'leafCurlApply',
      'leafFold',
      'leafFoldApply',
      'leafAlignment',
      'leafAlignmentApply',
      'leafGravity',
      'leafGravityApply',
      'leafHue',
      'leafSaturation',
      'leafContrast',
    ],
    palmControls: ['leafSize', 'leafDroop', 'leafCurl', 'leafFold', 'leafHue', 'leafSaturation', 'leafContrast'],
  },
  {
    id: 'voxel',
    label: 'Voxel',
    controls: ['voxelize', 'voxelDepth', 'voxelResolution', 'voxelMeshDetail', 'voxelPreview'],
    palmControls: ['voxelize', 'voxelResolution', 'voxelMeshDetail', 'voxelPreview'],
  },
  {
    id: 'scene',
    label: 'Scene',
    controls: ['season', 'seasonProgress', 'snowCover', 'quality', 'wind', 'sunAzimuth', 'sunElevation', 'sunIntensity', 'backdrop'],
  },
];

export function controlsForSpecies(group, species) {
  if (species === 'flowering') return [...(group.floweringExtra ?? []), ...group.controls];
  if (species === 'palm') return group.palmControls ?? group.controls;
  if (species === 'deadwood') return group.deadwoodControls ?? [...group.controls, ...(group.deadwoodExtra ?? [])];
  return group.controls;
}

const SAVANNA_BASE = {
  trunkRadius: 0.33,
  taper: 0.64,
  rootFlare: 1.1,
  barkTone: 0.33,
  branchLevels: 3,
  spread: 1.32,
  upBias: 0.38,
  droop: 0.2,
  gnarl: 0.52,
  crownWidth: 8.7,
  crownHeight: 2.65,
  scallop: 0.29,
  leafDensity: 1.27,
  leafSize: 0.68,
  leafFold: 0.72,
  leafCurl: 0.42,
  leafAlignment: 0.64,
  leafDroop: 0.19,
  leafContrast: 0.58,
  leafSaturation: 0.74,
};

const PRESET_OVERRIDES = {
  reference: {
    species: 'broadleaf',
    name: 'Reference Oak',
    blurb: 'A broad dome on a stout trunk with flared roots.',
    seed: 'amber-cedar-4821',
    tone: '#6ea732',
    values: {
      trunkHeight: 3.05,
      trunkRadius: 0.64,
      lean: 0.09,
      rootFlare: 1.68,
      limbs: 4,
      branchLevels: 3,
      spread: 1.16,
      crownWidth: 7.6,
      crownHeight: 4.25,
      scallop: 0.28,
      leafDensity: 1.18,
      leafHue: 0.19,
      leafSaturation: 0.81,
      leafSize: 0.96,
      leafCurl: 0.44,
      leafFold: 0.68,
      leafFoldApply: 78,
      leafAlignment: 0.61,
      leafAlignmentApply: 89,
      leafContrast: 0.65,
    },
  },
  'silver-maple': {
    species: 'broadleaf',
    name: 'Silver Maple',
    blurb: 'An open, airy broadleaf with folded leaves combed into a soft shell.',
    seed: 'silver-spruce-558',
    tone: '#7ba32b',
    values: {
      trunkHeight: 3.65,
      trunkRadius: 0.3,
      taper: 0.55,
      lean: 0.27,
      rootFlare: 0.81,
      rootLobes: 4,
      barkRidge: 0.21,
      barkTone: 0.71,
      limbs: 4,
      branchLevels: 3,
      spread: 1.4,
      upBias: 0.34,
      droop: 0.1,
      gnarl: 0.56,
      crownWidth: 7.1,
      crownHeight: 5.05,
      crownSkew: 0.34,
      puffs: 10,
      scallop: 0,
      leafDensity: 1.13,
      leafSize: 0.88,
      rosetteLeaves: 9,
      leafDroop: 0.34,
      leafCurl: 0.56,
      leafFold: 0.91,
      leafAlignment: 0.6,
      leafFoldApply: 71,
      leafAlignmentApply: 83,
      leafGravityApply: 13,
      leafContrast: 0.72,
    },
  },
  'silver-spruce': {
    species: 'conifer',
    name: 'Silver Spruce',
    blurb: 'A slim leader hung with soft, silver-green needle whorls.',
    seed: 'silver-spruce-558',
    tone: '#7ba34a',
    values: {
      trunkHeight: 4.4,
      trunkRadius: 0.26,
      taper: 0.45,
      lean: 0.16,
      rootFlare: 0.72,
      rootLobes: 4,
      barkRidge: 0.3,
      barkTone: 0.62,
      limbs: 4,
      branchLevels: 3,
      spread: 1.15,
      upBias: 0.4,
      droop: 0.35,
      gnarl: 0.4,
      crownWidth: 7.4,
      crownHeight: 6.0,
      crownSkew: 0,
      puffs: 8,
      scallop: 0.45,
      leafDensity: 1.5,
      leafSize: 1.05,
      rosetteLeaves: 9,
      leafDroop: 0.35,
      leafCurl: 0.3,
      leafFold: 0.06,
      leafAlignment: 0.1,
      leafGravity: 0.12,
      leafHue: 0.55,
      leafSaturation: 0.62,
      leafContrast: 0.62,
      wind: 0.28,
      sunAzimuth: 330,
      sunElevation: 52,
    },
  },
  'blue-fir': {
    species: 'conifer',
    name: 'Blue Fir',
    blurb: 'Narrow, steel-toned spire with dense, drooping whorls.',
    seed: 'blue-fir-204',
    tone: '#4f7f6b',
    values: {
      trunkHeight: 4.6,
      trunkRadius: 0.22,
      taper: 0.42,
      lean: 0.1,
      rootFlare: 0.85,
      rootLobes: 5,
      barkRidge: 0.45,
      barkTone: 0.42,
      limbs: 5,
      branchLevels: 3,
      spread: 1.3,
      upBias: 0.35,
      droop: 0.45,
      gnarl: 0.5,
      crownWidth: 6.4,
      crownHeight: 6.4,
      crownSkew: 0,
      puffs: 8,
      scallop: 0.55,
      leafDensity: 1.6,
      leafSize: 1.0,
      rosetteLeaves: 9,
      leafDroop: 0.4,
      leafCurl: 0.35,
      leafFold: 0.1,
      leafAlignment: 0.12,
      leafGravity: 0.15,
      leafHue: 0.62,
      leafSaturation: 0.55,
      leafContrast: 0.66,
      wind: 0.32,
      sunAzimuth: 318,
      sunElevation: 48,
    },
  },
  'alpine-fir': {
    species: 'conifer',
    name: 'Alpine Fir',
    blurb: 'A tall, tight alpine spire with steep, deep-green tiers.',
    seed: 'alpine-fir-771',
    tone: '#4f7d63',
    values: {
      trunkHeight: 4.55,
      trunkRadius: 0.2,
      taper: 0.38,
      lean: 0.06,
      rootFlare: 0.62,
      rootLobes: 5,
      barkRidge: 0.55,
      barkTone: 0.32,
      limbs: 4,
      branchLevels: 5,
      spread: 1.05,
      upBias: 0.55,
      droop: 0.3,
      gnarl: 0.55,
      crownWidth: 5.2,
      crownHeight: 6.6,
      crownSkew: 0,
      puffs: 8,
      scallop: 0.4,
      leafDensity: 1.7,
      leafSize: 0.92,
      rosetteLeaves: 10,
      leafDroop: 0.3,
      leafCurl: 0.3,
      leafFold: 0.05,
      leafAlignment: 0.1,
      leafGravity: 0.1,
      leafHue: 0.7,
      leafSaturation: 0.52,
      leafContrast: 0.68,
      wind: 0.22,
      sunAzimuth: 300,
      sunElevation: 56,
    },
  },
  'golden-spruce': {
    species: 'conifer',
    name: 'Golden Spruce',
    blurb: 'Warm yellow-green boughs on a broad, open tiered crown.',
    seed: 'golden-spruce-306',
    tone: '#a7b544',
    values: {
      trunkHeight: 3.7,
      trunkRadius: 0.24,
      taper: 0.5,
      lean: 0.18,
      rootFlare: 0.9,
      rootLobes: 4,
      barkRidge: 0.3,
      barkTone: 0.55,
      limbs: 4,
      branchLevels: 3,
      spread: 1.25,
      upBias: 0.4,
      droop: 0.4,
      gnarl: 0.45,
      crownWidth: 6.2,
      crownHeight: 5.6,
      crownSkew: 0,
      puffs: 8,
      scallop: 0.5,
      leafDensity: 1.45,
      leafSize: 1.05,
      rosetteLeaves: 9,
      leafDroop: 0.4,
      leafCurl: 0.35,
      leafFold: 0.08,
      leafAlignment: 0.1,
      leafGravity: 0.15,
      leafHue: 0.22,
      leafSaturation: 0.72,
      leafContrast: 0.55,
      wind: 0.3,
      sunAzimuth: 335,
      sunElevation: 50,
    },
  },
  'cedar-spire': {
    species: 'conifer',
    name: 'Cedar Spire',
    blurb: 'A slim, dark cedar column with short, windswept boughs.',
    seed: 'cedar-spire-919',
    tone: '#3f6f57',
    values: {
      trunkHeight: 4.3,
      trunkRadius: 0.22,
      taper: 0.34,
      lean: 0.05,
      rootFlare: 0.7,
      rootLobes: 4,
      barkRidge: 0.35,
      barkTone: 0.45,
      limbs: 3,
      branchLevels: 4,
      spread: 0.9,
      upBias: 0.5,
      droop: 0.25,
      gnarl: 0.6,
      crownWidth: 4.4,
      crownHeight: 6.6,
      crownSkew: 0,
      puffs: 8,
      scallop: 0.3,
      leafDensity: 1.65,
      leafSize: 0.9,
      rosetteLeaves: 9,
      leafDroop: 0.3,
      leafCurl: 0.28,
      leafFold: 0.04,
      leafAlignment: 0.1,
      leafGravity: 0.1,
      leafHue: 0.75,
      leafSaturation: 0.5,
      leafContrast: 0.7,
      wind: 0.2,
      sunAzimuth: 310,
      sunElevation: 58,
    },
  },
  lush: {
    species: 'broadleaf',
    name: 'Lush Broadleaf',
    blurb: 'Heavy emerald clusters drape over a short trunk.',
    seed: 'fern-hollow-217',
    tone: '#348845',
    values: {
      trunkHeight: 1.85,
      trunkRadius: 0.55,
      lean: -0.14,
      crownWidth: 6.65,
      crownHeight: 6.05,
      leafDensity: 1.32,
      leafSize: 1.03,
      leafCurl: 0.49,
      leafFold: 0.76,
      leafFoldApply: 82,
      leafAlignment: 0.54,
      leafAlignmentApply: 90,
      leafDroop: 0.48,
      leafGravity: 0.22,
      leafContrast: 0.54,
      scallop: 0.38,
      leafHue: 0.87,
      leafSaturation: 0.66,
      sunElevation: 55,
    },
  },
  sapling: {
    species: 'broadleaf',
    name: 'Young Sapling',
    blurb: 'Slim trunk, close leaves, spring energy.',
    seed: 'spring-birch-108',
    tone: '#8cc63f',
    values: {
      trunkHeight: 2.65,
      trunkRadius: 0.16,
      taper: 0.39,
      lean: 0.08,
      barkRidge: 0.3,
      limbs: 2,
      crownWidth: 3.2,
      crownHeight: 4.2,
      puffs: 6,
      scallop: 0.16,
      leafDensity: 0.76,
      leafSize: 0.69,
      rosetteLeaves: 7,
      leafDroop: 0.21,
      leafCurl: 0.39,
      leafFold: 0.58,
      leafFoldApply: 68,
      leafAlignment: 0.67,
      leafAlignmentApply: 90,
      leafContrast: 0.59,
      branchLevels: 3,
      rootFlare: 0.5,
      rootLobes: 4,
      crownSkew: -0.1,
      leafHue: 0.06,
      leafSaturation: 0.73,
    },
  },
  windblown: {
    species: 'broadleaf',
    name: 'Windblown',
    blurb: 'A leaning silhouette shaped by coastal wind.',
    seed: 'wild-ridge-633',
    tone: '#60884c',
    values: {
      trunkHeight: 4.1,
      lean: -1,
      crownSkew: -1,
      crownWidth: 8.3,
      crownHeight: 2.85,
      branchLevels: 2,
      gnarl: 0.6,
      spread: 1.2,
      upBias: 0.35,
      droop: 0.55,
      leafDroop: 0.55,
      wind: 0.55,
      trunkRadius: 0.33,
      puffs: 9,
      scallop: 0.23,
      leafDensity: 1.13,
      leafSize: 0.88,
      leafHue: 0.58,
      leafSaturation: 0.45,
      leafCurl: 0.5,
      leafFold: 0.81,
      leafFoldApply: 76,
      leafAlignment: 0.8,
      leafAlignmentApply: 93,
      leafGravity: 0.26,
      leafContrast: 0.67,
    },
  },
  bonsai: {
    species: 'broadleaf',
    name: 'Bonsai',
    blurb: 'Low, sculpted foliage pads over a twisting, buttressed base.',
    seed: 'stone-garden-431',
    tone: '#5d8f33',
    values: {
      trunkHeight: 1.35,
      trunkRadius: 0.5,
      taper: 0.72,
      rootFlare: 1.95,
      rootLobes: 6,
      crownWidth: 6.1,
      crownHeight: 2.5,
      puffs: 6,
      branchLevels: 2,
      gnarl: 0.62,
      spread: 1.08,
      upBias: 0.23,
      leafDensity: 1.28,
      leafSize: 0.72,
      leafHue: 0.74,
      leafSaturation: 0.62,
      leafDroop: 0.22,
      leafCurl: 0.42,
      leafFold: 0.72,
      leafFoldApply: 86,
      leafAlignment: 0.76,
      leafAlignmentApply: 95,
      leafContrast: 0.61,
      lean: 0.86,
      crownSkew: 0.39,
      barkTone: 0.35,
      scallop: 0.04,
      sunElevation: 55,
    },
  },
  autumn: {
    species: 'broadleaf',
    name: 'Autumn',
    blurb: 'A tall, tapering crown of amber and copper leaves.',
    seed: 'copper-dusk-341',
    tone: '#c07b2e',
    values: {
      trunkHeight: 2.6,
      lean: -0.21,
      branchLevels: 3,
      leafHue: -0.58,
      leafSaturation: 1.03,
      crownWidth: 5.4,
      crownHeight: 6.15,
      scallop: 0.15,
      leafDensity: 1.24,
      leafSize: 0.9,
      leafDroop: 0.43,
      leafCurl: 0.55,
      leafFold: 0.78,
      leafFoldApply: 67,
      leafAlignment: 0.69,
      leafAlignmentApply: 87,
      leafGravity: 0.23,
      trunkRadius: 0.39,
      barkTone: 0.42,
      sunElevation: 44,
    },
  },
  cherry: {
    species: 'broadleaf',
    name: 'Cherry Blossom',
    blurb: 'A sweeping pink canopy on five spreading limbs.',
    seed: 'sakura-breeze-512',
    tone: '#e9a6c1',
    values: {
      trunkHeight: 2.75,
      trunkRadius: 0.34,
      taper: 0.68,
      lean: 0.46,
      rootFlare: 1.15,
      barkTone: 0.23,
      limbs: 5,
      branchLevels: 3,
      spread: 1.34,
      upBias: 0.29,
      droop: 0.38,
      crownWidth: 8.85,
      crownHeight: 3.8,
      crownSkew: 0.42,
      puffs: 10,
      scallop: 0.22,
      leafDensity: 1.38,
      leafSize: 0.9,
      rosetteLeaves: 9,
      leafDroop: 0.28,
      leafCurl: 0.46,
      leafFold: 0.52,
      leafFoldApply: 80,
      leafAlignment: 0.65,
      leafAlignmentApply: 92,
      leafGravity: 0.05,
      leafHue: -1.32,
      leafSaturation: 0.57,
      leafContrast: 0.45,
      wind: 0.24,
      sunIntensity: 3.1,
      sunAzimuth: 320,
      sunElevation: 50,
    },
  },
  'weeping-willow': {
    species: 'willow',
    name: 'Weeping Willow',
    blurb: 'Broad green domes hung with long, overlapping curtains.',
    seed: 'willow-reference-317',
    tone: '#7fae2e',
    values: {
      trunkHeight: 3.1,
      trunkRadius: 0.68,
      taper: 0.48,
      lean: 0.2,
      rootFlare: 2,
      rootLobes: 5,
      barkRidge: 1,
      barkTone: 0.4,
      limbs: 2,
      branchLevels: 3,
      spread: 1.05,
      upBias: 0.45,
      droop: 0.9,
      gnarl: 0.4,
      crownWidth: 9,
      crownHeight: 4.7,
      crownSkew: 0.06,
      puffs: 5,
      scallop: 0.4,
      leafDensity: 1.15,
      leafSize: 1.25,
      rosetteLeaves: 7,
      leafDroop: 0.24,
      leafCurl: 0.42,
      leafFold: 0.08,
      leafGravity: 0,
      leafHue: 0.12,
      leafSaturation: 1.06,
      leafContrast: 0.6,
      wind: 0.34,
      sunAzimuth: 310,
      sunElevation: 58,
    },
  },
  'golden-willow': {
    species: 'willow',
    name: 'Golden Willow',
    blurb: 'A lighter, wind-swept crown with soft yellow-green curtains.',
    seed: 'golden-willow-226',
    tone: '#a8b93b',
    values: {
      trunkHeight: 2.9,
      trunkRadius: 0.44,
      taper: 0.55,
      lean: -0.2,
      rootFlare: 1.2,
      rootLobes: 4,
      barkRidge: 0.7,
      barkTone: 0.62,
      limbs: 3,
      branchLevels: 3,
      spread: 0.9,
      upBias: 0.55,
      droop: 0.65,
      gnarl: 0.55,
      crownWidth: 6.8,
      crownHeight: 4.2,
      crownSkew: -0.18,
      puffs: 5,
      scallop: 0.25,
      leafDensity: 0.95,
      leafSize: 1.15,
      rosetteLeaves: 8,
      leafCurl: 0.55,
      leafHue: -0.18,
      leafSaturation: 1.15,
      leafContrast: 0.75,
      wind: 0.26,
      sunAzimuth: 335,
      sunElevation: 54,
    },
  },
  'willow-sapling': {
    species: 'willow',
    name: 'Willow Sapling',
    blurb: 'A young willow with a compact crown and short, neat curtains.',
    seed: 'willow-sapling-118',
    tone: '#88ad4a',
    values: {
      trunkHeight: 2.2,
      trunkRadius: 0.3,
      taper: 0.62,
      lean: 0.1,
      rootFlare: 0.9,
      rootLobes: 4,
      barkRidge: 0.55,
      barkTone: 0.5,
      limbs: 3,
      branchLevels: 2,
      spread: 0.8,
      upBias: 0.6,
      droop: 0.5,
      gnarl: 0.35,
      crownWidth: 5.2,
      crownHeight: 3.2,
      crownSkew: 0.05,
      puffs: 5,
      scallop: 0.3,
      leafDensity: 0.9,
      leafSize: 1,
      rosetteLeaves: 6,
      leafHue: 0.05,
      leafSaturation: 0.95,
      leafContrast: 0.7,
      wind: 0.2,
      sunAzimuth: 320,
      sunElevation: 56,
    },
  },
  'riverbank-willow': {
    species: 'willow',
    name: 'Riverbank Willow',
    blurb: 'A tall, leaning trunk with long, cool-green curtains.',
    seed: 'riverbank-willow-428',
    tone: '#63965a',
    values: {
      trunkHeight: 4.25,
      trunkRadius: 0.39,
      taper: 0.53,
      lean: 0.88,
      rootFlare: 1.48,
      rootLobes: 4,
      barkRidge: 0.74,
      barkTone: 0.55,
      limbs: 2,
      branchLevels: 3,
      upBias: 0.4,
      droop: 0.93,
      gnarl: 0.58,
      crownWidth: 6.05,
      crownHeight: 4.2,
      crownSkew: 0.63,
      puffs: 5,
      leafDensity: 0.82,
      leafSize: 0.96,
      leafDroop: 0.5,
      leafCurl: 0.36,
      leafFold: 0.25,
      leafHue: 0.53,
      leafSaturation: 0.7,
      leafContrast: 0.65,
      wind: 0.42,
    },
  },
  'old-grove-willow': {
    species: 'willow',
    name: 'Old Grove Willow',
    blurb: 'A stocky, deeply carved trunk under a broad, dense crown.',
    seed: 'old-grove-willow-693',
    tone: '#587b2e',
    values: {
      trunkHeight: 2.65,
      trunkRadius: 0.74,
      taper: 0.61,
      lean: -0.32,
      rootFlare: 1.95,
      rootLobes: 6,
      barkRidge: 1,
      barkTone: 0.26,
      limbs: 3,
      branchLevels: 3,
      upBias: 0.32,
      droop: 0.76,
      gnarl: 0.89,
      crownWidth: 8.7,
      crownHeight: 3.4,
      crownSkew: -0.2,
      puffs: 8,
      leafDensity: 1.48,
      leafSize: 1.27,
      leafCurl: 0.49,
      leafFold: 0.17,
      leafHue: 0.22,
      leafSaturation: 0.85,
      leafContrast: 0.89,
      wind: 0.15,
    },
  },
  'coconut-palm': {
    species: 'palm',
    name: 'Coconut Palm',
    blurb: 'A leaning trunk with amber rings, broad green fronds, and a bunch of coconuts.',
    seed: 'coconut-palm-513',
    tone: '#7fae3f',
    values: {
      trunkHeight: 3.65,
      trunkRadius: 0.32,
      taper: 0.65,
      lean: 0.95,
      rootFlare: 1.9,
      rootLobes: 4,
      barkRidge: 0.72,
      barkTone: 0.55,
      crownWidth: 5.6,
      crownHeight: 3.5,
      crownSkew: 0.04,
      scallop: 0.78,
      leafSize: 1.26,
      leafDroop: 0.58,
      leafCurl: 0.36,
      leafFold: 0.42,
      leafHue: 0.13,
      leafSaturation: 0.93,
      leafContrast: 0.7,
      sunAzimuth: 315,
      sunElevation: 55,
    },
  },
  'trade-wind-palm': {
    species: 'palm',
    name: 'Trade Wind Palm',
    blurb: 'A tall, slender trunk bends into a lopsided sweep of long coastal fronds.',
    seed: 'trade-wind-palm-908',
    tone: '#66a755',
    values: {
      trunkHeight: 4.6,
      trunkRadius: 0.23,
      taper: 0.56,
      lean: -1,
      rootFlare: 1.7,
      rootLobes: 4,
      barkRidge: 0.69,
      barkTone: 0.37,
      crownWidth: 7.05,
      crownHeight: 3.1,
      crownSkew: -0.98,
      frondCount: 8,
      scallop: 0.92,
      leafSize: 1.03,
      leafDroop: 0.4,
      leafCurl: 0.59,
      leafFold: 0.45,
      leafHue: 0.32,
      leafSaturation: 0.87,
      wind: 0.48,
    },
  },
  'silver-palm': {
    species: 'palm',
    name: 'Silver Palm',
    blurb: 'An upright fountain of narrow blue-green fronds above a slim, clean trunk.',
    seed: 'silver-palm-632',
    tone: '#75a59b',
    values: {
      trunkHeight: 3.55,
      trunkRadius: 0.26,
      taper: 0.7,
      lean: 0.04,
      rootFlare: 0.78,
      barkRidge: 0.5,
      barkTone: 0.24,
      crownWidth: 4.5,
      crownHeight: 4.4,
      frondCount: 12,
      palmCoconuts: false,
      scallop: 0.39,
      leafSize: 0.8,
      leafDroop: 0.13,
      leafCurl: 0.18,
      leafFold: 0.52,
      leafHue: 0.99,
      leafSaturation: 0.41,
      leafContrast: 0.43,
      wind: 0.18,
    },
  },
  'golden-palm': {
    species: 'palm',
    name: 'Golden Palm',
    blurb: 'An open crown of honey-gold blades on a warm, gently curved trunk.',
    seed: 'golden-palm-374',
    tone: '#cba24e',
    values: {
      trunkHeight: 2.95,
      trunkRadius: 0.3,
      taper: 0.65,
      lean: 0.56,
      rootFlare: 1.52,
      barkRidge: 0.62,
      barkTone: 0.88,
      crownWidth: 5.75,
      crownHeight: 2.8,
      crownSkew: 0.19,
      frondCount: 7,
      palmCoconuts: false,
      scallop: 0.63,
      leafSize: 1.15,
      leafDroop: 0.47,
      leafCurl: 0.45,
      leafFold: 0.29,
      leafHue: -0.65,
      leafSaturation: 0.93,
      leafContrast: 0.63,
      wind: 0.28,
    },
  },
  'emerald-giant': {
    species: 'palm',
    name: 'Emerald Giant',
    blurb: 'A massive rooted trunk carries a dense, deep-green canopy of sweeping fronds.',
    seed: 'emerald-giant-823',
    tone: '#438954',
    values: {
      trunkHeight: 4.25,
      trunkRadius: 0.59,
      taper: 0.58,
      lean: -0.22,
      rootFlare: 1.95,
      rootLobes: 7,
      barkRidge: 0.86,
      barkTone: 0.31,
      crownWidth: 7.85,
      crownHeight: 4.2,
      crownSkew: -0.14,
      frondCount: 14,
      scallop: 0.73,
      leafSize: 1.5,
      leafDroop: 0.72,
      leafCurl: 0.51,
      leafFold: 0.48,
      leafHue: 0.58,
      leafSaturation: 1.05,
      leafContrast: 0.88,
      wind: 0.12,
    },
  },
  'umbrella-acacia': {
    species: 'savanna',
    name: 'Umbrella Acacia',
    blurb: 'A wide green parasol over an open, angular fork.',
    seed: 'mara-shade-317',
    tone: '#819735',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 2.75, lean: 0.46, limbs: 4, crownSkew: -0.19, puffs: 10, leafHue: 0.12,
    },
  },
  'african-thorn': {
    species: 'savanna',
    name: 'African Thorn',
    blurb: 'A slender, crooked trunk with scattered olive-green pads.',
    seed: 'thornveld-612',
    tone: '#879052',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 2.25, trunkRadius: 0.21, lean: -0.34, limbs: 3, gnarl: 0.81,
      crownWidth: 6.4, crownHeight: 4.2, puffs: 6, scallop: 0.97, droop: 0.56,
      leafDensity: 0.75, leafSize: 0.56, leafHue: 0.23, leafSaturation: 0.49,
    },
  },
  'golden-savanna': {
    species: 'savanna',
    name: 'Golden Savanna',
    blurb: 'Sunlit ochre tiers high on a warm, slender trunk.',
    seed: 'serengeti-gold-284',
    tone: '#d9a02e',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 3.85, trunkRadius: 0.29, barkTone: 0.62, lean: 0.12, gnarl: 0.31,
      crownWidth: 7.8, crownHeight: 3.3, puffs: 9, scallop: 0.62, droop: 0.52,
      leafSize: 0.74, leafHue: -0.36, leafSaturation: 0.95, sunElevation: 38,
    },
  },
  'windswept-acacia': {
    species: 'savanna',
    name: 'Windswept Acacia',
    blurb: 'Two long boughs sweep left with the wind.',
    seed: 'rift-wind-813',
    tone: '#659249',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 3.45, trunkRadius: 0.28, lean: -1, gnarl: 0.35, limbs: 2,
      crownSkew: -1, crownHeight: 2.25, puffs: 8, scallop: 0.47, leafDensity: 1.06,
      leafHue: 0.52, leafSaturation: 0.54, wind: 0.52,
    },
  },
  'ancient-flat-top': {
    species: 'savanna',
    name: 'Ancient Flat Top',
    blurb: 'A heavy, weathered base supports a low table of deep green.',
    seed: 'old-kopje-572',
    tone: '#507532',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 1.85, trunkRadius: 0.61, rootFlare: 1.73, rootLobes: 7, taper: 0.54,
      lean: 0.67, limbs: 5, branchLevels: 4, gnarl: 0.73, crownWidth: 9, crownHeight: 2.3,
      scallop: 0.09, leafDensity: 1.52, leafSize: 0.78, leafHue: 0.69, leafSaturation: 0.64,
    },
  },
  'copper-veld': {
    species: 'savanna',
    name: 'Copper Veld',
    blurb: 'Staggered copper-red tiers above a short, crooked trunk.',
    seed: 'ember-veld-316',
    tone: '#bd5028',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 1.5, trunkRadius: 0.28, lean: -0.6, barkTone: 0.24, limbs: 5, gnarl: 0.72,
      crownWidth: 7.65, crownHeight: 3.75, crownSkew: 0.12, puffs: 8, scallop: 0.97, droop: 0.79,
      leafHue: -0.76, leafSize: 0.71, leafDensity: 1.08, leafSaturation: 0.91,
    },
  },
  'highveld-acacia': {
    species: 'savanna',
    name: 'Highveld Acacia',
    blurb: 'A slender trunk leans right beneath a high, sage-green umbrella.',
    seed: 'silver-sky-318',
    tone: '#74976a',
    values: {
      ...SAVANNA_BASE,
      trunkHeight: 4.55, trunkRadius: 0.23, lean: 0.92, gnarl: 0.27,
      crownWidth: 6.7, crownHeight: 3.05, crownSkew: 0.83, puffs: 7, scallop: 0.57, droop: 0.41,
      leafHue: 0.87, leafSize: 0.63, leafDensity: 1.11, leafSaturation: 0.4, sunIntensity: 3.3,
    },
  },
  'haunted-oak': {
    species: 'deadwood',
    name: 'Haunted Oak',
    blurb: 'A dark hollow trunk with crooked, grasping limbs and mossy roots.',
    seed: 'hollow-moon-410',
    tone: '#684534',
    values: {
      trunkHeight: 2.6, trunkRadius: 0.64, taper: 0.62, rootFlare: 1.85, rootLobes: 7,
      lean: -0.26, limbs: 5, spread: 1.22, upBias: 0.62, gnarl: 0.72, crownWidth: 8.1, crownHeight: 4.4,
      barkTone: 0.28, hollow: 1, moss: 0.85, breakage: 0.12, wind: 0.16,
    },
  },
  'lightning-struck': {
    species: 'deadwood',
    name: 'Lightning Struck',
    blurb: 'Charcoal bark and sharply snapped boughs on a leaning trunk.',
    seed: 'thunderhead-415',
    tone: '#483934',
    values: {
      trunkHeight: 3.45, trunkRadius: 0.47, taper: 0.78, lean: -0.81, rootFlare: 1.44,
      limbs: 5, gnarl: 0.53, crownWidth: 7.6, crownHeight: 5.2, crownSkew: -0.35,
      barkTone: 0.02, breakage: 0.75, hollow: 0.32, sunIntensity: 2.8,
    },
  },
  'ancient-snag': {
    species: 'deadwood',
    name: 'Ancient Snag',
    blurb: 'A tall bleached sentinel with a few splintered stubs.',
    seed: 'silent-ridge-412',
    tone: '#948579',
    values: {
      trunkHeight: 4.25, trunkRadius: 0.53, taper: 0.72, lean: 0.11, rootFlare: 1.56,
      limbs: 4, branchLevels: 3, upBias: 0.22, gnarl: 0.21, crownWidth: 4.75, crownHeight: 6.3,
      bleach: 0.61, moss: 0.49, hollow: 0.9, breakage: 0.72,
    },
  },
  'desert-skeleton': {
    species: 'deadwood',
    name: 'Desert Skeleton',
    blurb: 'Sun-bleached forks reach sideways from a twisted windward base.',
    seed: 'salt-pan-415',
    tone: '#c5905d',
    values: {
      trunkHeight: 1.85, trunkRadius: 0.35, lean: 0.92, rootFlare: 1.64, limbs: 4,
      spread: 1.41, upBias: 0.48, droop: 0.35, gnarl: 0.75, crownWidth: 8.9, crownHeight: 3.4,
      crownSkew: 0.38, barkTone: 0.92, bleach: 0.36, breakage: 0.24, groundProps: false,
    },
  },
  'fallen-elder': {
    species: 'deadwood',
    name: 'Fallen Elder',
    blurb: 'A moss-covered fallen leader with a few surviving shoots.',
    seed: 'forest-floor-410',
    tone: '#64733b',
    values: {
      trunkHeight: 1.35, trunkRadius: 0.55, taper: 0.86, lean: 0.58, rootFlare: 1.7,
      fallAngle: 90, limbs: 2, gnarl: 0.42, crownWidth: 5.7, crownHeight: 5.8,
      breakage: 0.32, moss: 0.86, hollow: 0.54, budCover: 0.32, leafSize: 0.69, leafHue: 0.37,
      rosetteLeaves: 6, leafFold: 0.6, wind: 0.12,
    },
  },
  'winter-birch': {
    species: 'deadwood',
    name: 'Winter Birch',
    blurb: 'Fine upright twigs and the last copper leaves on a pale trunk.',
    seed: 'first-frost-414',
    tone: '#c9bda8',
    values: {
      trunkHeight: 3.95, trunkRadius: 0.22, taper: 0.51, lean: -0.19, rootFlare: 0.78,
      barkRidge: 0.34, limbs: 4, branchLevels: 5, spread: 1.09, upBias: 0.68, gnarl: 0.19,
      crownWidth: 6.2, crownHeight: 5.6, bleach: 0.92, barkTone: 0.96, breakage: 0.1,
      budCover: 0.22, rosetteLeaves: 5, leafSize: 0.62, leafHue: -0.62, leafGravity: 0.42,
    },
  },
  'bog-stump': {
    species: 'deadwood',
    name: 'Bog Stump',
    blurb: 'A jagged stump with a low hollow and long moss-covered roots.',
    seed: 'bog-stump-522',
    tone: '#637039',
    values: {
      trunkHeight: 1.35, trunkRadius: 0.78, taper: 0.88, branchLevels: 2, rootFlare: 1.75,
      rootLobes: 7, lean: -0.18, crownWidth: 3.2, crownHeight: 2.2, breakage: 1,
      gnarl: 0.37, moss: 0.95, hollow: 0.89, barkTone: 0.41, upBias: 0.12, droop: 0.62,
    },
  },
  'ivory-fork': {
    species: 'deadwood',
    name: 'Ivory Fork',
    blurb: 'Pale upright forks frame a sun-bleached central snag.',
    seed: 'ivory-fork-523',
    tone: '#b8ad98',
    values: {
      trunkHeight: 2.25, trunkRadius: 0.33, taper: 0.72, branchLevels: 3, lean: 0.16,
      rootFlare: 1.36, crownWidth: 7.35, crownHeight: 6.45, upBias: 0.91, gnarl: 0.38,
      spread: 0.87, bleach: 0.93, barkTone: 0.64, breakage: 0.43, groundProps: false,
    },
  },
  'gale-scar': {
    species: 'deadwood',
    name: 'Gale Scar',
    blurb: 'Dark, wind-bent boughs sweep left above a firmly rooted base.',
    seed: 'gale-scar-527',
    tone: '#614732',
    values: {
      trunkHeight: 3.1, trunkRadius: 0.38, taper: 0.72, lean: -1, crownSkew: -1,
      gnarl: 0.34, crownWidth: 8.9, crownHeight: 3.65, upBias: 0.25, breakage: 0.41,
      spread: 1.13, barkTone: 0.18, rootFlare: 1.69, moss: 0.28,
    },
  },
  'last-ember': {
    species: 'deadwood',
    name: 'Last Ember',
    blurb: 'Scarlet leaves cling to the tips of wide, twisting limbs.',
    seed: 'last-ember-531',
    tone: '#b13c24',
    values: {
      trunkHeight: 2.15, trunkRadius: 0.46, lean: 0.4, limbs: 5, crownWidth: 8.65,
      crownHeight: 3.4, spread: 1.37, gnarl: 0.54, breakage: 0.12, leafHue: -0.78,
      leafSaturation: 1.04, leafGravity: 0.32, leafFold: 0.65, budCover: 0.68,
      leafSize: 0.91, rosetteLeaves: 7, barkTone: 0.3, hollow: 0.48,
    },
  },
  'japanese-sakura': {
    species: 'flowering', name: 'Japanese Sakura', seed: 'sakura-kyoto-17-1', tone: '#ed98b8',
    blurb: 'Blush pink blossoms drift from a spreading, dark-barked tree.',
    values: {
      trunkHeight: 2.35, trunkRadius: 0.42, barkTone: 0.2, lean: -0.48, limbs: 4, gnarl: 0.63,
      crownWidth: 7.45, crownHeight: 3.45, puffs: 9, leafSize: 0.78, leafHue: -1.39, leafAlignment: 0.78,
      leafSaturation: 0.41, blossomDensity: 0.94, blossomSize: 0.24, fallingPetals: 0.52,
    },
  },
  'pink-magnolia': {
    species: 'flowering', name: 'Pink Magnolia', seed: 'magnolia-82-1', tone: '#d15188',
    blurb: 'Large cupped flowers with deep rose throats on a compact crown.',
    values: {
      trunkHeight: 1.85, trunkRadius: 0.29, taper: 0.74, lean: 0.12, crownWidth: 4.1,
      crownHeight: 4.4, puffs: 7, upBias: 0.78, leafHue: 0.92, leafSize: 0.89, leafSaturation: 0.44,
      leafAlignment: 0.84, leafFold: 0.4, leafDensity: 0.72, blossomDensity: 0.24,
      blossomSize: 0.3, petalCount: 8, petalCup: 0.91, petalHue: 333, petalLightness: 0.76,
      fallingPetals: 0.09,
    },
  },
  'purple-jacaranda': {
    species: 'flowering', name: 'Purple Jacaranda', seed: 'jacaranda-491-2', tone: '#9065db',
    blurb: 'Lilac sprays soften the high crown of a slender, leaning tree.',
    values: {
      trunkHeight: 4.3, trunkRadius: 0.35, lean: 0.75, barkTone: 0.36, crownWidth: 7.15,
      crownHeight: 4.85, crownSkew: 0.34, scallop: 0.96, leafHue: -1.99, leafSize: 0.8, leafSaturation: 0.44,
      leafDensity: 1.15, leafAlignment: 0.8, blossomDensity: 0.84, blossomSize: 0.21,
      petalCup: 0.66, flowerDrop: 0.32, petalHue: 262, petalLightness: 0.74, fallingPetals: 0.37,
    },
  },
  'golden-shower': {
    species: 'flowering', name: 'Golden Shower', seed: 'cassia-23', tone: '#f5bd17',
    blurb: 'Long chains of golden yellow flowers hang below glossy green leaves.',
    values: {
      trunkHeight: 3.75, trunkRadius: 0.34, lean: -0.13, crownWidth: 5.7, crownHeight: 4.25,
      puffs: 9, leafHue: 0.62, leafSize: 1, leafGravity: 0.52, leafAlignment: 0.83,
      leafSaturation: 0.5, blossomDensity: 0.61, flowerDrop: 1, petalHue: 47,
      petalSaturation: 1, petalLightness: 0.55, fallingPetals: 0.18,
    },
  },
  'white-dogwood': {
    species: 'flowering', name: 'White Dogwood', seed: 'dogwood-106', tone: '#e1dcb2',
    blurb: 'Four ivory petals frame each gold center against fresh spring greens.',
    values: {
      trunkHeight: 2.05, trunkRadius: 0.26, lean: -0.29, crownWidth: 5.4, crownHeight: 3.35,
      puffs: 8, limbs: 4, branchLevels: 3, barkTone: 0.64, leafSize: 0.87, leafHue: 0.44,
      leafAlignment: 0.9, leafSaturation: 0.48, blossomDensity: 0.47, blossomSize: 0.23,
      petalCount: 4, petalCup: 0.12, petalHue: 52, petalSaturation: 0.53, petalLightness: 0.94,
    },
  },
  'royal-poinciana': {
    species: 'flowering', name: 'Royal Poinciana', seed: 'flame-tree-42', tone: '#eb4122',
    blurb: 'Broad, low boughs carry a fiery canopy of scarlet blooms.',
    values: {
      trunkHeight: 2.45, trunkRadius: 0.57, rootFlare: 1.59, lean: 0.54, limbs: 5,
      spread: 1.26, upBias: 0.22, crownWidth: 8.95, crownHeight: 2.5, scallop: 0.45,
      crownSkew: 0.22, leafHue: 0.84, leafSize: 0.81, leafAlignment: 0.87, leafSaturation: 0.48,
      blossomDensity: 0.77, blossomSize: 0.25, petalHue: 8, petalSaturation: 0.96,
      petalLightness: 0.59, fallingPetals: 0.15,
    },
  },
  'copper-willow': {
    species: 'willow',
    name: 'Copper Willow',
    blurb: 'An open autumn crown with copper blades and exposed forks.',
    seed: 'copper-willow-512',
    tone: '#be6f2d',
    values: {
      trunkHeight: 3.35,
      trunkRadius: 0.45,
      taper: 0.52,
      lean: -0.38,
      rootFlare: 1.28,
      barkRidge: 0.78,
      barkTone: 0.33,
      limbs: 4,
      branchLevels: 3,
      upBias: 0.49,
      droop: 0.38,
      gnarl: 0.67,
      crownWidth: 7.25,
      crownHeight: 3.05,
      crownSkew: -0.3,
      puffs: 6,
      leafDensity: 0.7,
      leafSize: 1.05,
      leafDroop: 0.2,
      leafCurl: 0.64,
      leafFold: 0.32,
      leafHue: -0.67,
      leafSaturation: 1.07,
      leafContrast: 0.62,
      wind: 0.27,
    },
  },
};

/**
 * Built-in rail art is pre-rendered so first load never builds extra trees.
 * Bump the folder (v1 -> v2) whenever a preset's values or the foliage look
 * change, otherwise browsers and the CDN keep serving the old picture.
 */
const PRESET_THUMBNAIL_DIR = 'thumbs/v3';

const PRESET_THUMBNAILS = {
  reference: 'thumbs/v10/reference.webp',
  lush: 'thumbs/v10/lush.webp',
  sapling: 'thumbs/v10/sapling.webp',
  windblown: 'thumbs/v10/windblown.webp',
  bonsai: 'thumbs/v10/bonsai.webp',
  autumn: 'thumbs/v10/autumn.webp',
  cherry: 'thumbs/v10/cherry.webp',
  'silver-spruce': `${PRESET_THUMBNAIL_DIR}/silver-spruce.webp`,
  'blue-fir': `${PRESET_THUMBNAIL_DIR}/blue-fir.webp`,
  'alpine-fir': `${PRESET_THUMBNAIL_DIR}/alpine-fir.webp`,
  'golden-spruce': `${PRESET_THUMBNAIL_DIR}/golden-spruce.webp`,
  'cedar-spire': `${PRESET_THUMBNAIL_DIR}/cedar-spire.webp`,
  'silver-maple': `${PRESET_THUMBNAIL_DIR}/silver-maple.webp`,
  'weeping-willow': 'thumbs/v6/weeping-willow.webp',
  'golden-willow': 'thumbs/v6/golden-willow.webp',
  'willow-sapling': 'thumbs/v6/willow-sapling.webp',
  'riverbank-willow': 'thumbs/v6/riverbank-willow.webp',
  'old-grove-willow': 'thumbs/v6/old-grove-willow.webp',
  'copper-willow': 'thumbs/v6/copper-willow.webp',
  'coconut-palm': 'thumbs/v8/coconut-palm.webp',
  'trade-wind-palm': 'thumbs/v8/trade-wind-palm.webp',
  'silver-palm': 'thumbs/v8/silver-palm.webp',
  'golden-palm': 'thumbs/v8/golden-palm.webp',
  'emerald-giant': 'thumbs/v8/emerald-giant.webp',
  'umbrella-acacia': 'thumbs/v11/umbrella-acacia.webp',
  'african-thorn': 'thumbs/v11/african-thorn.webp',
  'golden-savanna': 'thumbs/v11/golden-savanna.webp',
  'windswept-acacia': 'thumbs/v11/windswept-acacia.webp',
  'ancient-flat-top': 'thumbs/v11/ancient-flat-top.webp',
  'copper-veld': 'thumbs/v11/copper-veld.webp',
  'highveld-acacia': 'thumbs/v11/highveld-acacia.webp',
  'haunted-oak': 'thumbs/v12/haunted-oak.webp',
  'lightning-struck': 'thumbs/v12/lightning-struck.webp',
  'ancient-snag': 'thumbs/v12/ancient-snag.webp',
  'desert-skeleton': 'thumbs/v12/desert-skeleton.webp',
  'fallen-elder': 'thumbs/v12/fallen-elder.webp',
  'winter-birch': 'thumbs/v12/winter-birch.webp',
  'bog-stump': 'thumbs/v12/bog-stump.webp',
  'ivory-fork': 'thumbs/v12/ivory-fork.webp',
  'gale-scar': 'thumbs/v12/gale-scar.webp',
  'last-ember': 'thumbs/v12/last-ember.webp',
  'japanese-sakura': 'thumbs/v13/japanese-sakura.webp',
  'pink-magnolia': 'thumbs/v13/pink-magnolia.webp',
  'purple-jacaranda': 'thumbs/v13/purple-jacaranda.webp',
  'golden-shower': 'thumbs/v13/golden-shower.webp',
  'white-dogwood': 'thumbs/v13/white-dogwood.webp',
  'royal-poinciana': 'thumbs/v13/royal-poinciana.webp',
};

export const PRESETS = Object.entries(PRESET_OVERRIDES).map(([id, preset]) => ({
  id,
  name: preset.name,
  blurb: preset.blurb,
  tone: preset.tone,
  seed: preset.seed,
  species: preset.species ?? 'broadleaf',
  thumbnail: PRESET_THUMBNAILS[id] ?? null,
  params: {
    ...DEFAULTS,
    ...preset.values,
    species: preset.species ?? 'broadleaf',
    seed: preset.seed,
  },
}));

/** Built-ins for one structural family, in rail order. */
export function presetsForSpecies(species) {
  return PRESETS.filter((preset) => preset.species === species);
}

export function getPreset(id) {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}

/* --------------------------- custom presets --------------------------- */

export const CUSTOM_PRESETS_KEY = 'canopytree-custom-presets-v1';

const CUSTOM_ID_PATTERN = /^custom-[a-z0-9-]+$/;

export function isCustomPresetId(id) {
  return typeof id === 'string' && CUSTOM_ID_PATTERN.test(id);
}

export function createCustomPresetId() {
  const stamp = Date.now().toString(36);
  const salt = Math.random().toString(36).slice(2, 8);
  return `custom-${stamp}-${salt}`;
}

export function cleanPresetName(name) {
  const text = String(name ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 42);
  return text || 'Untitled look';
}

/** A leaf colour for the rail fallback, derived from the saved foliage. */
export function presetTone(params) {
  const rawHue = params.leafHue < 0 ? 78 + params.leafHue * 80 : 78 + params.leafHue * 36;
  const hue = Math.round(((rawHue % 360) + 360) % 360);
  const saturation = Math.round(Math.min(88, Math.max(32, params.leafSaturation * 76)));
  return `hsl(${hue} ${saturation}% 42%)`;
}

export function createCustomPreset({ name, params, thumbnail = null } = {}) {
  const cleanParams = normalizeParams(params);
  return {
    id: createCustomPresetId(),
    name: cleanPresetName(name ?? cleanParams.seed),
    blurb: 'Saved in your browser.',
    tone: presetTone(cleanParams),
    seed: cleanParams.seed,
    params: cleanParams,
    ...(thumbnail ? { thumbnail } : {}),
    createdAt: Date.now(),
  };
}

function restoreCustomPreset(entry) {
  if (!entry || typeof entry !== 'object' || !entry.params || typeof entry.params !== 'object') {
    return null;
  }
  const params = normalizeParams(entry.params);
  const thumbnail =
    typeof entry.thumbnail === 'string' && entry.thumbnail.startsWith('data:image/') ? entry.thumbnail : null;
  return {
    id: isCustomPresetId(entry.id) ? entry.id : createCustomPresetId(),
    name: cleanPresetName(entry.name ?? params.seed),
    blurb: typeof entry.blurb === 'string' ? entry.blurb.slice(0, 120) : 'Saved in your browser.',
    tone: typeof entry.tone === 'string' && entry.tone ? entry.tone : presetTone(params),
    seed: params.seed,
    params,
    ...(thumbnail ? { thumbnail } : {}),
    createdAt: Number(entry.createdAt) || Date.now(),
  };
}

export function loadCustomPresets() {
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(CUSTOM_PRESETS_KEY) || '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(stored)) return [];
  const seen = new Set();
  const presets = [];
  for (const entry of stored) {
    const preset = restoreCustomPreset(entry);
    if (!preset || seen.has(preset.id)) continue;
    seen.add(preset.id);
    presets.push(preset);
  }
  return presets;
}

export function saveCustomPresets(presets) {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
    return true;
  } catch {
    // Thumbnails are the biggest part of the payload. Keep the presets even
    // when the browser is close to its storage quota.
    try {
      localStorage.setItem(
        CUSTOM_PRESETS_KEY,
        JSON.stringify(presets.map(({ thumbnail, ...rest }) => rest)),
      );
      return true;
    } catch {
      return false;
    }
  }
}

export function serializePresets(presets) {
  return `${JSON.stringify(
    {
      format: 'canopytree-presets',
      version: 1,
      presets: presets.map((preset) => ({
        name: preset.name,
        params: preset.params,
      })),
    },
    null,
    2,
  )}\n`;
}

function presetEntries(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  if (Array.isArray(data.presets)) return data.presets;
  if (Array.isArray(data.looks)) return data.looks;
  if (data.preset && typeof data.preset === 'object') return [data.preset];
  return [data];
}

/**
 * Read a preset file. Accepts a single preset, an array of presets, or a
 * library written by `serializePresets`, and ignores entries with no tree data.
 */
export function parsePresetFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }

  const presets = [];
  for (const entry of presetEntries(data)) {
    if (!entry || typeof entry !== 'object') continue;
    const source =
      entry.params && typeof entry.params === 'object'
        ? entry.params
        : entry.values && typeof entry.values === 'object'
          ? entry.values
          : entry;
    const hasTreeParam = Object.keys(PARAM_META).some((key) =>
      Object.prototype.hasOwnProperty.call(source, key),
    );
    if (!hasTreeParam) continue;
    const params = normalizeParams(source);
    presets.push({
      name: cleanPresetName(entry.name ?? params.seed),
      params,
    });
  }

  if (!presets.length) throw new Error('No presets were found in that file.');
  return presets;
}

export function cloneParams(params) {
  return { ...params };
}

export function clampParam(key, value) {
  const meta = PARAM_META[key];
  if (!meta) return value;
  // Older saved looks and v1 links used three named quality levels.
  if (key === 'quality') {
    if (value === 'low') return 0;
    if (value === 'medium') return 50;
    if (value === 'high') return 100;
  }
  if (meta.type === 'toggle') {
    return value === true || value === 1 || value === 'true' || value === 'on';
  }
  if (meta.type === 'options') {
    return meta.options.some((option) => option.value === value) ? value : DEFAULTS[key];
  }
  const number = Number(value);
  if (!Number.isFinite(number)) return DEFAULTS[key];
  return Math.min(meta.max, Math.max(meta.min, number));
}

// Sample slider ticks, skipping the current tick so even a single roll has an effect.
export function rollParam(key, current, rng) {
  const { type, min, max, step, decimals } = PARAM_META[key];
  if (type === 'toggle') return !current;
  const last = Math.round((max - min) / step);
  const previous = Math.round((current - min) / step);
  const roll = rng.int(0, last - 1);
  const tick = roll >= previous ? roll + 1 : roll;
  return Number((min + tick * step).toFixed(decimals));
}

export function normalizeParams(input = {}) {
  const params = { ...DEFAULTS };
  params.seed = sanitizeSeed(input.seed ?? DEFAULTS.seed);
  for (const key of Object.keys(PARAM_META)) {
    if (input[key] !== undefined) params[key] = clampParam(key, input[key]);
  }
  return params;
}

/* ----------------------------- URL state ----------------------------- */

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '==='.slice((padded.length + 3) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeState(params, presetId) {
  const overrides = {};
  for (const key of Object.keys(DEFAULTS)) {
    if (key === 'seed') continue;
    if (params[key] !== DEFAULTS[key]) overrides[key] = params[key];
  }
  const payload = {
    v: 1,
    s: params.seed,
    p: overrides,
    ...(presetId ? { preset: presetId } : {}),
  };
  return toBase64Url(JSON.stringify(payload));
}

// Remote MCP recipes use a preset plus only changed values. Regular share
// links continue to use the self-contained v1 payload above.
export function studioHash(params, options) {
  const { preset, formats, width, height, transparent, animated } = options;
  const base = getPreset(preset).params;
  const query = new URLSearchParams({ tree: preset });
  for (const [key, value] of Object.entries(params)) {
    if (value !== base[key]) query.set(key, value);
  }
  const files = formats.filter(format => format !== 'link');
  if (files.length) query.set('files', files.join(','));
  if (files.includes('png')) {
    if (width !== 1024) query.set('width', width);
    if (height !== width) query.set('height', height);
    if (transparent) query.set('transparent', '1');
  }
  if (animated) query.set('animated', '1');
  return query.toString();
}

function decodeStudioHash(hash) {
  const query = new URLSearchParams(hash);
  const preset = PRESETS.find(item => item.id === query.get('tree'));
  if (!preset) return null;
  const params = { ...preset.params };
  if (query.has('seed')) params.seed = sanitizeSeed(query.get('seed'));
  for (const key of Object.keys(PARAM_META)) {
    if (key !== 'species' && key !== 'voxelPreview' && query.has(key)) {
      params[key] = clampParam(key, query.get(key));
    }
  }
  const files = (query.get('files') ?? '').split(',');
  const formats = ['png', 'glb', 'json'].filter(type => files.includes(type));
  const pixels = (key, fallback) => {
    const value = Number(query.get(key));
    return Number.isInteger(value) && value >= 128 && value <= 4096 ? value : fallback;
  };
  const width = pixels('width', 1024);
  return {
    params, presetId: preset.id,
    downloads: formats.length ? {
      formats, width, height: pixels('height', width),
      transparent: query.get('transparent') === '1',
      animated: query.get('animated') === '1' && params.wind > 0,
    } : null,
  };
}

export function decodeState(hash) {
  if (!hash) return null;
  try {
    if (hash.startsWith('tree=')) return decodeStudioHash(hash);
    const raw = fromBase64Url(hash);
    const payload = JSON.parse(raw);
    if (!payload || payload.v !== 1) return null;
    const params = normalizeParams({ ...DEFAULTS, ...(payload.p ?? {}), seed: payload.s ?? DEFAULTS.seed });
    const presetId = typeof payload.preset === 'string' && payload.preset ? payload.preset : null;
    return { params, presetId };
  } catch {
    return null;
  }
}

/** Build a shareable URL for the current state. */
export function buildShareUrl(params, presetId) {
  const url = new URL(window.location.href);
  url.hash = encodeState(params, presetId);
  return url.toString();
}
