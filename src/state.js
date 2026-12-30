import { sanitizeSeed } from './rng.js';
import { LEAF_SHAPES } from './leafShapes.js';
import { studies, studyModifiers } from './studies.js';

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
  rootLength: 100,
  rootThickness: 100,
  rootExposure: 50,
  rootTwist: 0,
  secondaryRoots: 0,
  buttressHeight: 0,
  propRoots: 0,
  stiltHeight: 38,
  rootArch: 60,
  forkHeight: 48,
  propagules: 0,
  layerSpread: 75,
  trunkSwell: 75,
  shoulderHeight: 65,
  leafCover: 70,
  seedPods: 0,
  trunkBend: 55,
  cascade: 0,
  padDepth: 36,
  planter: false,
  potHue: 195,
  potDepth: 26,
  caneCount: 7,
  cactusForm: 'arms',
  woodPalette: 'native',
  trunkWave: 0,
  bendFrequency: 100,
  caneUniformity: 0,
  branchGirth: 100,
  twigProfile: 'fine',
  armLayout: 'spiral',
  crownLayout: 'free',
  crownLift: 0,
  padWidth: 100,
  tierSpacing: 'loose',
  domeLayout: 'radial',
  frondSpacing: 'varied',
  leafLayout: 'sprays',
  needleProfile: 'soft',
  strandProfile: 'full',
  bladeWidth: 59,
  canopyGradient: 'vertical',
  rootDrop: 'long',
  potShape: 'oval',
  fruitPlacement: 'hanging',
  fallenFruit: 0,
  bloomLayout: 'clusters',
  glowFlowers: 0,
  pendants: 0,
  mushroomPalette: 'warm',
  groundLayout: 'spread',
  fitView: 'close',
  fantasyForm: 'grove',
  spiral: 35,
  canopyHue: 174,
  glowHue: 185,
  glow: 45,
  runes: 3,
  crystals: 0,
  wisps: 32,
  stemCount: 4,
  ribCount: 10,
  ribDepth: 44,
  cactusHue: 123,
  spineDensity: 48,
  spineLength: 6,
  cactusBlooms: 0,
  cactusBloomSize: 21,
  caneHeight: 6.5,
  caneDiameter: 21,
  caneSegments: 10,
  caneSpacing: 22,
  caneFan: 55,
  caneHue: 93,
  sprayStart: 48,
  rootVariation: 40,
  barkRidge: 0.95,
  barkTone: 0.5,
  hollow: 0,
  moss: 0,
  knots: 0,
  vines: 0,
  hangingRoots: 0,
  flowers: 0,
  fruits: 0,
  fruitHue: 8,
  fruitShape: 'apple',
  fruitSize: 17,
  fruitCluster: 2,
  stemLength: 85,
  ripeness: 100,
  mushrooms: 0,
  fallenLeaves: 0,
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
  leafShape: 'oval',
  secondaryShape: 'lance',
  leafMix: 0,
  sizeVariation: 0,
  leafGradient: 0,
  clusterColor: 0,
  canopyGaps: 0,
  clumping: 0,
  tipDensity: 100,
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
  age: 50,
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
  {
    id: 'tropical',
    label: 'Tropical',
    blurb: 'Layered rainforest crowns, broad leaves and buttressed trunks.',
  },
  {
    id: 'bamboo',
    label: 'Bamboo',
    blurb: 'Segmented canes with raised nodes and airy sprays of pointed leaves.',
  },
  {
    id: 'baobab',
    label: 'Baobab',
    blurb: 'Swollen trunks, crooked upward forks and sparse tufts of leaves.',
  },
  {
    id: 'bonsai',
    label: 'Bonsai',
    blurb: 'Trained trunks, layered foliage pads and glazed ceramic pots.',
  },
  {
    id: 'mangrove',
    label: 'Mangrove',
    blurb: 'Branching stilt roots support a raised trunk and a spreading coastal crown.',
  },
  {
    id: 'fruit',
    label: 'Fruit',
    blurb: 'Orchard trees with clusters of fruit on branching stems.',
  },
  {
    id: 'cactus',
    label: 'Cactus',
    blurb: 'Ribbed columns, branching pads and succulent rosettes with spines and flowers.',
  },
  {
    id: 'fantasy', label: 'Fantasy',
    blurb: 'Spiraling trees, luminous crystals and giant spotted mushrooms.',
  },
];

function choice(label, options, hint) {
  return { label, type: 'options', options: Object.entries(options).map(([value, label]) => ({ value, label })), hint };
}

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
  rootLobes: { label: 'Root count', min: 3, max: 10, step: 1, decimals: 0, hint: 'Number of main roots around the trunk.' },
  rootLength: { label: 'Root length', min: 50, max: 250, step: 1, decimals: 0, unit: '%', hint: 'Stretch the roots outward from the trunk.' },
  rootThickness: { label: 'Root thickness', min: 50, max: 160, step: 1, decimals: 0, unit: '%', hint: 'Change the girth of each root without moving its tip.' },
  rootExposure: { label: 'Exposure', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Bury the roots or lift their shoulders above the soil.' },
  rootTwist: { label: 'Twist', min: -75, max: 75, step: 1, decimals: 0, unit: '°', hint: 'Sweep the roots clockwise or counterclockwise as they spread.' },
  secondaryRoots: { label: 'Secondary roots', min: 0, max: 12, step: 1, decimals: 0, hint: 'Fork smaller roots off the main roots. Longer roots show the forks best.' },
  buttressHeight: { label: 'Buttress height', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Raise supporting ridges where roots meet the trunk.' },
  propRoots: { label: 'Prop roots', min: 0, max: 16, step: 1, decimals: 0, hint: 'Grow woody pillars from lower boughs down to the ground.' },
  stiltHeight: { label: 'Stilt height', min: 10, max: 75, step: 1, decimals: 0, unit: '%', hint: 'Lift the trunk above the ground while keeping the crown at the same height.' },
  rootArch: { label: 'Root arch', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Curve the stilts outward before they descend to the ground.' },
  forkHeight: { label: 'Root fork height', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Move secondary root forks up toward the trunk.' },
  propagules: { label: 'Propagules', min: 0, max: 36, step: 1, decimals: 0, hint: 'Hang slender green seedlings from the branches.' },
  layerSpread: { label: 'Layer spacing', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Lift the central crown away from the lower fans.' },
  trunkSwell: { label: 'Trunk swelling', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Widen the body of the trunk below the fork.' },
  shoulderHeight: { label: 'Shoulder height', min: 15, max: 95, step: 1, decimals: 0, unit: '%', hint: 'Raise or lower the widest part of the swollen trunk.' },
  leafCover: { label: 'Leaf cover', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Choose how many twig tips carry tufts. Zero reveals the bare crown.' },
  seedPods: { label: 'Seed pods', min: 0, max: 32, step: 1, decimals: 0, hint: 'Suspend long, ochre pods from the outer forks, even on a bare tree.' },
  trunkBend: { label: 'Trunk bend', min: -100, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Train the trunk into an S curve. Change the sign to reverse the bend.' },
  cascade: { label: 'Cascade', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Extend the first branch outward and down toward the pot.' },
  padDepth: { label: 'Pad thickness', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Shape the foliage pads from flat shelves to rounded clouds.' },
  planter: { label: 'Ceramic pot', type: 'toggle', hint: 'Include the pot and soil in the studio, PNGs and GLBs.' },
  potHue: { label: 'Glaze hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Choose the color of the ceramic glaze.' },
  potDepth: { label: 'Pot depth', min: 15, max: 85, step: 1, decimals: 0, unit: '%', hint: 'Make the pot deeper while keeping the soil level at the roots.' },
  caneCount: { label: 'Cane count', min: 1, max: 15, step: 1, decimals: 0, hint: 'Add stems around the central cane in a widening spiral.' },
  fantasyForm: {
    label: 'Crown form', type: 'options', hint: 'Grow a branching grove tree, hanging curtains or a giant mushroom.',
    options: [
      { value: 'grove', label: 'Grove' }, { value: 'veil', label: 'Veil' }, { value: 'cap', label: 'Cap' },
    ],
  },
  spiral: { label: 'Trunk spiral', min: -100, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Coil the trunk in either direction between the roots and fork.' },
  canopyHue: { label: 'Crown hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Base hue of the leaves, curtains or mushroom cap.' },
  glowHue: { label: 'Glow hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Color of the runes, crystals and drifting lights.' },
  glow: { label: 'Glow strength', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Light the crown and ornaments from within, including in GLB exports.' },
  runes: { label: 'Bark runes', min: 0, max: 8, step: 1, decimals: 0, hint: 'Wind luminous diamond markings around the trunk.' },
  crystals: { label: 'Crystal clusters', min: 0, max: 30, step: 1, decimals: 0, hint: 'Grow faceted shards from the crown and roots.' },
  wisps: { label: 'Drifting lights', min: 0, max: 150, step: 1, decimals: 0, hint: 'Floating motes in the studio and PNGs. Omitted from GLB.' },
  woodPalette: choice('Wood palette', { native: 'Species', brown: 'Warm brown' }, 'Use the family’s wood color or a warm brown base. Bark tone adjusts both.'),
  trunkWave: { label: 'Trunk wave', min: -100, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Bend the waist into an S curve. Negative values reverse the bend.' },
  bendFrequency: { label: 'Bend frequency', min: 50, max: 200, step: 1, decimals: 0, unit: '%', hint: 'Fit more or fewer curves along the trained trunk.' },
  caneUniformity: { label: 'Even cane heights', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Raise the shorter canes toward the tallest shoot.' },
  branchGirth: { label: 'Arm thickness', min: 40, max: 130, step: 1, decimals: 0, unit: '%', hint: 'Scale the branching arms independently of the swollen trunk.' },
  twigProfile: choice('Twig profile', { fine: 'Fine', stout: 'Stout' }, 'Stout forks reach farther and taper more slowly.'),
  armLayout: choice('Arm layout', { spiral: 'Spiral', paired: 'Opposite' }, 'Place the first two arms on opposite sides at staggered heights.'),
  crownLayout: choice('Crown layout', { free: 'Free', rings: 'Stacked rings' }, 'Train the leaders into two rings of leaf clusters below a central crown.'),
  crownLift: { label: 'Crown lift', min: 0, max: 40, step: 1, decimals: 0, unit: '%', hint: 'Raise the leaf fans above the fork as a share of crown height.' },
  padWidth: { label: 'Pad width', min: 60, max: 150, step: 1, decimals: 0, unit: '%', hint: 'Widen the foliage pads without lengthening the branches.' },
  tierSpacing: choice('Tier spacing', { loose: 'Varied', even: 'Even' }, 'Even spacing raises the bottom tier and reduces gaps between whorls.'),
  domeLayout: choice('Dome layout', { radial: 'Radial', open: 'Open front' }, 'Move the front curtains aside to reveal the fork.'),
  frondSpacing: choice('Frond spacing', { varied: 'Varied', even: 'Even' }, 'Distribute the lower fronds more evenly around the trunk.'),
  leafLayout: choice('Leaf arrangement', { sprays: 'Sprays', layers: 'Layered fans' }, 'Stack overlapping rings of leaves on each pad or branch tip.'),
  needleProfile: choice('Needle profile', { soft: 'Soft', tapered: 'Tapered' }, 'Taper the leader to a point and deepen the shadows between tiers.'),
  strandProfile: choice('Strand profile', { full: 'Full', pointed: 'Pointed' }, 'Narrow the hanging blades and emphasize their lobes.'),
  bladeWidth: { label: 'Blade width', min: 30, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Widen the bamboo leaves without changing their length.' },
  canopyGradient: choice('Color direction', { vertical: 'Height', horizontal: 'Across crown' }, 'Spread cluster colors from side to side using the cluster color range.'),
  rootDrop: choice('Hanging root length', { long: 'Long', short: 'Short' }, 'Choose how far aerial roots trail below the branches.'),
  potShape: choice('Planter shape', { oval: 'Oval', tray: 'Rectangle' }, 'Choose a rounded pot or a rectangular tray with muted glaze.'),
  fruitPlacement: choice('Fruit placement', { hanging: 'Hanging', nestled: 'In foliage' }, 'Hang the fruit below branches or tuck it into the crown.'),
  fallenFruit: { label: 'Fallen fruit', min: 0, max: 12, step: 1, decimals: 0, hint: 'Reserve part of the fruit count for the ground around the roots.' },
  bloomLayout: choice('Flower arrangement', { clusters: 'Clusters', single: 'Single blooms' }, 'Place individual bright flowers close to the leaves or gather them in sprays.'),
  glowFlowers: { label: 'Glowing flowers', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Scatter luminous gold flowers across the crown.' },
  pendants: { label: 'Crystal pendants', min: 0, max: 24, step: 1, decimals: 0, hint: 'Suspend glowing crystals from the boughs.' },
  mushroomPalette: choice('Mushroom colors', { warm: 'Warm', pastel: 'Pastel' }, 'Choose russet caps or a mix of mint, lilac and gold.'),
  groundLayout: choice('Ground arrangement', { spread: 'Spread', compact: 'Compact' }, 'Adjust the size and spacing of grass and stones.'),
  fitView: choice('Fit tree framing', { close: 'Close', wide: 'Wide' }, 'Wide framing raises the camera and leaves more room around the tree when fitting or centering a PNG.'),
  cactusForm: {
    label: 'Growth form', type: 'options', hint: 'Choose how the stems grow and branch.',
    options: [
      { value: 'arms', label: 'Arms' }, { value: 'pipes', label: 'Columns' }, { value: 'pad', label: 'Pads' },
      { value: 'barrel', label: 'Barrels' }, { value: 'rosette', label: 'Rosette' },
    ],
  },
  stemCount: { label: 'Stem count', min: 1, max: 24, step: 1, decimals: 0, hint: 'Total stems, including the main column, pads or succulent blades.' },
  ribCount: { label: 'Rib count', min: 5, max: 20, step: 1, decimals: 0, hint: 'Number of ridges around each stem.' },
  ribDepth: { label: 'Rib depth', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Deepen the grooves between ridges. Pads and rosettes have a gentler relief.' },
  cactusHue: { label: 'Stem hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Shift the skin from sage to blue or another hue.' },
  spineDensity: { label: 'Spine density', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Fill more sites along the ridges or rosette edges.' },
  spineLength: { label: 'Spine length', min: 0, max: 18, step: 1, decimals: 0, unit: 'cm', hint: 'Length of the golden spines on mature stems.' },
  cactusBlooms: { label: 'Cactus flowers', min: 0, max: 12, step: 1, decimals: 0, hint: 'Grow flowers at the tips and around the upper ribs.' },
  cactusBloomSize: { label: 'Flower radius', min: 5, max: 42, step: 1, decimals: 0, unit: 'cm', hint: 'Spread the petals around each golden center.' },
  caneHeight: { label: 'Cane height', min: 2, max: 10, step: 0.05, decimals: 2, unit: 'm', hint: 'Height of the tallest cane at maturity.' },
  caneDiameter: { label: 'Cane diameter', min: 6, max: 42, step: 1, decimals: 0, unit: 'cm', hint: 'Base width of the main cane at maturity.' },
  caneSegments: { label: 'Segments', min: 4, max: 18, step: 1, decimals: 0, hint: 'Number of sections on the tallest cane. Shorter stems have fewer joints.' },
  caneSpacing: { label: 'Cane spacing', min: 0, max: 80, step: 1, decimals: 0, unit: 'cm', hint: 'Spread the bases apart without changing the cane angles.' },
  caneFan: { label: 'Outward lean', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Fan the outer canes away from the center.' },
  caneHue: { label: 'Cane hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Color the canes independently of their leaves.' },
  sprayStart: { label: 'First shoots', min: 15, max: 90, step: 1, decimals: 0, unit: '%', hint: 'Set how far up each cane the leafy branches begin.' },
  rootVariation: { label: 'Placement variation', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Vary the spacing and reach of individual roots using the tree seed.' },
  barkRidge: { label: 'Bark relief', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Depth of the carved bark ridges.' },
  barkTone: { label: 'Bark tone', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Warmth and darkness of the bark.' },
  hollow: { label: 'Trunk hollow', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Depth of the recessed knot in the trunk.' },
  moss: { label: 'Moss', min: 0, max: 1, step: 0.01, decimals: 2, hint: 'Green patches on exposed roots and low branches.' },
  knots: { label: 'Extra knots', min: 0, max: 6, step: 1, decimals: 0, hint: 'Carve additional ringed knots into the trunk.' },
  vines: { label: 'Climbing vines', min: 0, max: 5, step: 1, decimals: 0, hint: 'Wind leafy stems around the trunk.' },
  hangingRoots: { label: 'Hanging roots', min: 0, max: 24, step: 1, decimals: 0, hint: 'Grow tapering aerial roots from the boughs.' },
  flowers: { label: 'Flowers', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Scatter blossoms over leafy clusters. Spring boosts flowering and winter suppresses it.' },
  fruits: { label: 'Fruit count', min: 0, max: 60, step: 1, decimals: 0, hint: 'Hang fruit from the lower faces of leafy clusters.' },
  fruitHue: { label: 'Fruit hue', min: 0, max: 360, step: 1, decimals: 0, unit: '°', hint: 'Change fruit color without moving the stems.' },
  fruitShape: {
    label: 'Fruit shape', type: 'options', hint: 'Choose the fruit profile. Hue and size are independent.',
    options: [
      { value: 'apple', label: 'Apple' }, { value: 'pear', label: 'Pear' }, { value: 'orange', label: 'Orange' },
      { value: 'lemon', label: 'Lemon' }, { value: 'cherry', label: 'Cherry' }, { value: 'plum', label: 'Plum' },
    ],
  },
  fruitSize: { label: 'Fruit radius', min: 5, max: 32, step: 1, decimals: 0, unit: 'cm', hint: 'Set the typical radius of a mature fruit.' },
  fruitCluster: { label: 'Fruit per cluster', min: 1, max: 5, step: 1, decimals: 0, hint: 'Group the fruit count into bunches sharing a stem.' },
  stemLength: { label: 'Stem length', min: 15, max: 300, step: 5, decimals: 0, unit: '%', hint: 'Lower the fruit beneath the leaves by extending the stems.' },
  ripeness: { label: 'Ripeness', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Blend green fruit toward the selected hue.' },
  mushrooms: { label: 'Mushrooms', min: 0, max: 24, step: 1, decimals: 0, hint: 'Grow small groups of spotted mushrooms around the roots.' },
  fallenLeaves: { label: 'Fallen leaves', min: 0, max: 180, step: 1, decimals: 0, hint: 'Scatter curled leaves across the ground around the tree.' },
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
  frondCount: { label: 'Leaf count', min: 5, max: 14, step: 1, decimals: 0, hint: 'Number of palm leaves at mature age, including the center spear. Younger and older palms grow fewer leaves.' },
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

  leafShape: { label: 'Leaf shape', type: 'options', options: LEAF_SHAPES, hint: 'The main silhouette of each leaf.' },
  secondaryShape: { label: 'Second shape', type: 'options', options: LEAF_SHAPES, hint: 'Raise Shape mix to include this silhouette.' },
  leafMix: { label: 'Shape mix', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Share of leaves using the second shape.' },
  sizeVariation: { label: 'Size variation', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Mix smaller and larger blades around the same attachment points.' },
  leafGradient: { label: 'Tip gradient', min: -100, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Tint each blade from its base to a cooler or warmer tip.', scale: ['Cool', 'Original', 'Warm'] },
  clusterColor: { label: 'Cluster color', min: 0, max: 60, step: 1, decimals: 0, unit: '°', hint: 'Vary hue between groups of leaves using the tree seed.' },
  canopyGaps: { label: 'Canopy gaps', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Open patches in the canopy to reveal the branches.' },
  clumping: { label: 'Clumping', min: 0, max: 100, step: 1, decimals: 0, unit: '%', hint: 'Gather neighboring rosettes into bunches on each crown mass.' },
  tipDensity: { label: 'Tip density', min: 0, max: 200, step: 1, decimals: 0, unit: '%', hint: 'Control the extra leaf sprays on branch ends. 100% keeps the original sprays.' },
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

  age: {
    label: 'Tree age', min: 0, max: 100, step: 1, decimals: 0, unit: '%',
    hint: 'Grow from sapling (0%) through the original tree (50%) to ancient (100%).',
    scale: ['Sapling', 'Mature', 'Ancient'],
  },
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
    scale: ['Low', 'Medium', 'High'],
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
    modifiers: {
      woodPalette: ['fantasy', 'mangrove'], trunkWave: ['fruit', 'flowering', 'fantasy'],
      bendFrequency: ['bonsai'], caneUniformity: ['bamboo'],
    },
    fantasyExtra: ['fantasyForm', 'spiral'],
    cactusControls: ['cactusForm', 'trunkHeight', 'trunkRadius', 'cactusHue', 'ribCount', 'ribDepth', 'lean'],
    baobabExtra: ['trunkSwell', 'shoulderHeight'],
    bonsaiExtra: ['trunkBend'],
    bambooControls: ['caneCount', 'caneHeight', 'caneDiameter', 'caneSegments', 'caneSpacing', 'caneFan', 'caneHue', 'barkTone', 'taper', 'lean'],
    controls: ['trunkHeight', 'trunkRadius', 'taper', 'lean', 'barkRidge', 'barkTone'],
    deadwoodExtra: ['hollow', 'bleach', 'fallAngle'],
  },
  {
    id: 'roots',
    randomizable: true,
    label: 'Roots',
    cactusControls: [],
    bambooControls: [],
    tropicalExtra: ['propRoots'],
    mangroveExtra: ['stiltHeight', 'rootArch', 'forkHeight'],
    controls: [
      'rootLobes', 'rootFlare', 'rootLength', 'rootThickness', 'rootExposure',
      'rootTwist', 'secondaryRoots', 'buttressHeight', 'rootVariation',
    ],
  },
  {
    id: 'limbs',
    randomizable: true,
    label: 'Limbs',
    modifiers: { branchGirth: ['baobab'], twigProfile: ['deadwood'], armLayout: ['cactus'] },
    cactusControls: ['stemCount', 'spread', 'gnarl'],
    bonsaiExtra: ['cascade'],
    bambooControls: ['spread', 'upBias', 'droop', 'gnarl'],
    controls: ['limbs', 'branchLevels', 'spread', 'upBias', 'droop', 'gnarl'],
    deadwoodExtra: ['breakage'],
    palmControls: [],
  },
  {
    id: 'crown',
    randomizable: true,
    label: 'Crown',
    modifiers: {
      crownLayout: ['fruit', 'flowering', 'fantasy'], crownLift: ['tropical', 'mangrove'],
      padWidth: ['bonsai'], tierSpacing: ['conifer'], domeLayout: ['willow', 'fantasy'],
      frondSpacing: ['palm'], canopyGradient: ['fantasy'],
    },
    fantasyExtra: ['canopyHue'],
    cactusControls: [],
    bonsaiExtra: ['padDepth'],
    bambooControls: ['sprayStart'],
    tropicalExtra: ['layerSpread'],
    mangroveExtra: ['layerSpread'],
    floweringExtra: ['blossomDensity', 'blossomSize', 'petalCount', 'petalCup', 'flowerDrop', 'fallingPetals'],
    controls: ['crownWidth', 'crownHeight', 'crownSkew', 'puffs', 'scallop'],
    deadwoodControls: ['crownWidth', 'crownHeight', 'crownSkew'],
    palmControls: ['crownWidth', 'crownHeight', 'crownSkew', 'scallop', 'palmCoconuts'],
  },
  {
    id: 'leaves',
    randomizable: true,
    label: 'Leaves',
    modifiers: {
      frondCount: ['palm'],
      leafLayout: ['savanna', 'bonsai', 'baobab', 'tropical', 'mangrove'],
      needleProfile: ['conifer'], strandProfile: ['willow', 'fantasy'], bladeWidth: ['bamboo'],
    },
    cactusControls: [],
    baobabExtra: ['leafCover'],
    bambooControls: ['leafShape', 'secondaryShape', 'leafMix', 'leafDensity', 'leafSize', 'sizeVariation', 'leafGradient', 'clusterColor', 'canopyGaps', 'leafDroop', 'leafCurl', 'leafFold', 'leafGravity', 'leafHue', 'leafSaturation', 'leafContrast'],
    floweringExtra: ['petalHue', 'petalSaturation', 'petalLightness'],
    deadwoodControls: ['budCover', 'leafShape', 'secondaryShape', 'leafMix', 'leafSize', 'sizeVariation', 'leafGradient', 'clusterColor', 'rosetteLeaves', 'leafDroop', 'leafCurl', 'leafFold', 'leafGravity', 'leafHue', 'leafSaturation', 'leafContrast'],
    controls: [
      'leafShape',
      'secondaryShape',
      'leafMix',
      'leafDensity',
      'leafSize',
      'sizeVariation',
      'leafGradient',
      'clusterColor',
      'canopyGaps',
      'clumping',
      'tipDensity',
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
    palmControls: ['leafSize', 'sizeVariation', 'leafGradient', 'clusterColor', 'leafDroop', 'leafCurl', 'leafFold', 'leafHue', 'leafSaturation', 'leafContrast'],
  },
  {
    id: 'details',
    label: 'Details',
    modifiers: {
      rootDrop: ['broadleaf', 'willow', 'savanna', 'flowering', 'tropical', 'mangrove', 'fantasy'],
      potShape: ['bonsai'], fruitPlacement: ['fruit'], fallenFruit: ['fruit'],
      bloomLayout: ['flowering', 'broadleaf', 'savanna', 'tropical', 'bonsai', 'fruit'],
      glowFlowers: ['fantasy'], pendants: ['fantasy'], mushroomPalette: ['fantasy'],
    },
    fantasyExtra: ['glowHue', 'glow', 'runes', 'crystals', 'wisps'],
    cactusControls: ['spineDensity', 'spineLength', 'cactusBlooms', 'cactusBloomSize', 'petalHue'],
    baobabExtra: ['seedPods'],
    mangroveExtra: ['propagules'],
    fruitExtra: ['fruitShape', 'fruits', 'fruitCluster', 'fruitSize', 'stemLength', 'fruitHue', 'ripeness'],
    bonsaiExtra: ['planter', 'potHue', 'potDepth'],
    bambooControls: ['mushrooms', 'fallenLeaves'],
    randomizable: true,
    controls: ['moss', 'knots', 'vines', 'hangingRoots', 'flowers', 'fruits', 'fruitHue', 'mushrooms', 'fallenLeaves'],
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
    controls: ['age', 'season', 'seasonProgress', 'snowCover', 'quality', 'wind', 'sunAzimuth', 'sunElevation', 'sunIntensity', 'backdrop', 'groundLayout', 'fitView'],
  },
];

export function controlsForSpecies(group, species, params) {
  const controls = familyControls(group, species, params);
  if (!group.modifiers) return controls;
  const modifiers = Object.keys(group.modifiers).filter(key => {
    if (!group.modifiers[key].includes(species)) return false;
    if (key === 'armLayout') return !params || params.cactusForm === 'arms';
    if (species !== 'fantasy' || !params) return true;
    if (key === 'strandProfile' || key === 'domeLayout') return params.fantasyForm === 'veil';
    if (['crownLayout', 'canopyGradient', 'glowFlowers', 'pendants'].includes(key)) return params.fantasyForm === 'grove';
    return key !== 'rootDrop' || params.fantasyForm !== 'cap';
  });
  return [...modifiers, ...controls];
}

function familyControls(group, species, params) {
  if (species === 'fantasy') {
    const hidden = ['leafHue', 'flowers', 'fruits', 'fruitHue'];
    if (params?.fantasyForm === 'cap') {
      if (group.id === 'leaves' || group.id === 'limbs') return [];
      hidden.push('hangingRoots', 'fallenLeaves', 'crownSkew', 'puffs', 'scallop', 'voxelDepth');
    }
    const base = params?.fantasyForm === 'veil' && group.id === 'leaves'
      ? familyControls(group, 'willow') : group.controls;
    return [...(group.fantasyExtra ?? []), ...base.filter(key => !hidden.includes(key))];
  }
  if (species === 'cactus') return group.cactusControls ?? group.controls;
  if (species === 'fruit' && group.fruitExtra) {
    return [...group.fruitExtra, ...group.controls.filter(key => key !== 'hangingRoots' && !group.fruitExtra.includes(key))];
  }
  if (species === 'mangrove') {
    const hidden = ['rootFlare', 'rootExposure', 'buttressHeight', 'flowers', 'fruits', 'fruitHue'];
    return [...(group.mangroveExtra ?? []), ...group.controls.filter(key => !hidden.includes(key))];
  }
  if (species === 'bonsai') {
    const hidden = ['crownHeight', 'tipDensity', 'hangingRoots', 'fruits', 'fruitHue', 'fallenLeaves', 'mushrooms'];
    return [...(group.bonsaiExtra ?? []), ...group.controls.filter(key => !hidden.includes(key))];
  }
  if (species === 'baobab') {
    if (group.id === 'crown') return ['crownWidth', 'crownHeight', 'crownSkew'];
    const hidden = ['hangingRoots', 'flowers', 'fruits', 'fruitHue', 'tipDensity', 'clumping'];
    return [...(group.baobabExtra ?? []), ...group.controls.filter(key => !hidden.includes(key))];
  }
  if (species === 'bamboo') return group.bambooControls ?? group.controls;
  if (group.id === 'details') {
    const broad = species === 'broadleaf' || species === 'savanna' || species === 'tropical';
    return group.controls.filter(key => {
      if (key === 'knots') return species !== 'palm';
      if (key === 'hangingRoots') return broad || species === 'willow' || species === 'flowering';
      if (key === 'flowers') return broad;
      if (key === 'fruits' || key === 'fruitHue') return broad || species === 'flowering';
      if (key === 'fallenLeaves') return species !== 'palm' && species !== 'conifer';
      return true;
    });
  }
  if (species === 'flowering') return [...(group.floweringExtra ?? []), ...group.controls];
  if (species === 'tropical') return [...(group.tropicalExtra ?? []), ...group.controls];
  if (species === 'palm') return group.palmControls ?? group.controls;
  if (species === 'deadwood') return group.deadwoodControls ?? [...group.controls, ...(group.deadwoodExtra ?? [])];
  if (group.id === 'leaves') {
    if (species === 'savanna') return group.controls.filter(key => key !== 'tipDensity');
    if (species === 'willow' || species === 'conifer') {
      return group.controls.filter(key => !['leafShape', 'secondaryShape', 'leafMix', 'clumping', 'tipDensity'].includes(key));
    }
  }
  return group.controls;
}

const FANTASY_BASE = {
  trunkHeight: 3.6, trunkRadius: 0.48, lean: 0.05, rootLobes: 7, rootLength: 162,
  rootTwist: 32, secondaryRoots: 5, buttressHeight: 46, barkTone: 0.75, leafDensity: 0.72,
  leafSaturation: 0.84, clusterColor: 16, sizeVariation: 32, backdrop: 'charcoal', wind: 0.28,
};

const CACTUS_BASE = {
  trunkHeight: 4.6, trunkRadius: 0.39, lean: 0.04, gnarl: 0.43, spread: 1.1,
  wind: 0.08, petalHue: 345, groundProps: false,
};

const FRUIT_BASE = {
  trunkHeight: 2.05, trunkRadius: 0.35, taper: 0.61, lean: 0.12, barkRidge: 0.68, barkTone: 0.36,
  rootLobes: 6, rootFlare: 1.42, rootLength: 127, rootExposure: 42, rootTwist: 13,
  limbs: 4, branchLevels: 3, gnarl: 0.55, spread: 1.08, upBias: 0.48, droop: 0.36,
  crownWidth: 5.65, crownHeight: 3.6, crownSkew: 0, scallop: 0.42, puffs: 8,
  leafSize: 0.77, leafDensity: 0.98, leafAlignment: 0.68, leafHue: 0.56, leafSaturation: 0.63,
  leafGradient: 24, sizeVariation: 24, clusterColor: 6, leafDroop: 0.28, rosetteLeaves: 7,
  moss: 0.23, wind: 0.19, fruits: 48,
};

const MANGROVE_BASE = {
  trunkHeight: 3.75, trunkRadius: 0.43, taper: 0.65, lean: 0.14, barkRidge: 0.62, barkTone: 0.51,
  rootLobes: 7, rootLength: 102, rootThickness: 94, rootTwist: 12, rootVariation: 64, secondaryRoots: 6,
  limbs: 4, branchLevels: 3, gnarl: 0.53, upBias: 0.46, spread: 1.08, droop: 0.38,
  puffs: 8, crownWidth: 6.3, crownHeight: 3.35, layerSpread: 49, scallop: 0.46, crownSkew: 0,
  leafDensity: 0.83, leafSize: 0.96, leafAlignment: 0.74, leafHue: 0.69, leafSaturation: 0.65,
  leafGradient: 26, clusterColor: 7, leafDroop: 0.39, sizeVariation: 23, moss: 0.31, wind: 0.24,
  groundProps: false,
};

const BONSAI_BASE = {
  trunkHeight: 3.15, trunkRadius: 0.4, taper: 0.42, rootLobes: 7, rootFlare: 1.58,
  rootLength: 118, rootThickness: 79, rootExposure: 48, rootTwist: 17,
  barkRidge: 0.81, barkTone: 0.27, lean: 0.1, limbs: 4, branchLevels: 3,
  gnarl: 0.63, spread: 0.94, upBias: 0.46, droop: 0.42,
  crownWidth: 5.15, crownSkew: 0.09, puffs: 7, scallop: 0.38,
  leafDensity: 0.96, leafSize: 0.66, leafDroop: 0.18, leafAlignment: 0.82, leafHue: 0.68,
  leafSaturation: 0.59, leafContrast: 0.48, sizeVariation: 22, leafGradient: 18,
  moss: 0.37, planter: true, groundProps: false, wind: 0.13,
};

const BAOBAB_BASE = {
  trunkHeight: 3.85, trunkRadius: 0.7, taper: 0.72, lean: 0.04, barkTone: 0.53, barkRidge: 0.38,
  rootLobes: 7, rootLength: 113, rootThickness: 73, rootFlare: 1.19, rootExposure: 34, buttressHeight: 48,
  limbs: 5, branchLevels: 4, gnarl: 0.65, upBias: 0.6, droop: 0.43, spread: 1.04,
  crownWidth: 7.55, crownHeight: 3.4, crownSkew: 0, leafSize: 0.83, leafDensity: 1.25,
  leafHue: 0.36, leafSaturation: 0.63, leafAlignment: 0.28, sizeVariation: 29, leafGradient: 32,
  rosetteLeaves: 8, wind: 0.14,
};

const BAMBOO_BASE = {
  trunkRadius: 0.17, rootFlare: 0, barkRidge: 0.12, barkTone: 0.54, taper: 0.43,
  lean: 0.06, gnarl: 0.25, spread: 0.82, upBias: 0.48, droop: 0.43, voxelDepth: 0,
  leafShape: 'lance', secondaryShape: 'oval', leafSize: 1.23, leafDensity: 1.15, leafDroop: 0.42,
  leafCurl: 0.18, leafFold: 0.48, sizeVariation: 36, leafGradient: 20, clusterColor: 7,
  leafHue: 0.57, leafSaturation: 0.74, leafContrast: 0.44, wind: 0.4,
};

const TROPICAL_BASE = {
  rootFlare: 1.75, rootLength: 155, buttressHeight: 85, rootLobes: 7, rootExposure: 65,
  trunkRadius: 0.56, taper: 0.62, barkTone: 0.38, barkRidge: 0.74, gnarl: 0.55,
  limbs: 4, branchLevels: 3, puffs: 9, scallop: 0.58, crownWidth: 7.4, crownHeight: 5.4,
  leafDensity: 0.65, leafSize: 1.27, rosetteLeaves: 6, leafMix: 24, sizeVariation: 38,
  leafAlignment: 0.8, leafDroop: 0.56, leafHue: 0.78, leafSaturation: 0.72,
  leafGradient: 25, clusterColor: 8, moss: 0.46, vines: 2, hangingRoots: 5,
};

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
    name: 'Cushion Oak',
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
    name: 'Lace Maple',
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
    name: 'Mint Skirt',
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
    name: 'Pleated Fir',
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
    name: 'Alpine Needle',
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
    name: 'Lime Fringe',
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
    name: 'Cedar Spear',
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
    name: 'Jade Billows',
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
    name: 'Lime Torch',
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
    name: 'Wind Shelf',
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
    name: 'Low Parasol',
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
    name: 'Amber Flame',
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
    name: 'Berry Cloud',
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
    name: 'Twin Drapes',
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
    name: 'Gold Tassels',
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
    name: 'Leaf Cloak',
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
    name: 'River Bend',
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
    name: 'Moss Mantle',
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
    name: 'Coco Fan',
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
    name: 'Sea Breeze',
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
    name: 'Teal Plumes',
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
    name: 'Gilt Fronds',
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
    name: 'Ringed Palm',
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
    name: 'Forked Table',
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
    name: 'Cloud Steps',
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
    name: 'Ochre Shade',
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
    name: 'Gale Wing',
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
    name: 'Broad Chalice',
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
    name: 'Ember Mesa',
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
    name: 'High Sail',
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
    name: 'Moss Hollow',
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
    name: 'Charred Claw',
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
    name: 'Split Spire',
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
    name: 'Bone Fan',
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
    name: 'Fallen Arch',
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
    name: 'Frost Lace',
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
    name: 'Root Throne',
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
    name: 'Chalk Fork',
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
    name: 'Gale Hook',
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
    name: 'Fire Buds',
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
    species: 'flowering', name: 'Rose Clouds', seed: 'sakura-kyoto-17-1', tone: '#ed98b8',
    blurb: 'Blush pink blossoms drift from a spreading, dark-barked tree.',
    values: {
      trunkHeight: 2.35, trunkRadius: 0.42, barkTone: 0.2, lean: -0.48, limbs: 4, gnarl: 0.63,
      crownWidth: 7.45, crownHeight: 3.45, puffs: 9, leafSize: 0.78, leafHue: -1.39, leafAlignment: 0.78,
      leafSaturation: 0.41, blossomDensity: 0.94, blossomSize: 0.24, fallingPetals: 0.52,
    },
  },
  'pink-magnolia': {
    species: 'flowering', name: 'Pink Spire', seed: 'magnolia-82-1', tone: '#d15188',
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
    species: 'flowering', name: 'Violet Mist', seed: 'jacaranda-491-2', tone: '#9065db',
    blurb: 'Lilac sprays soften the high crown of a slender, leaning tree.',
    values: {
      trunkHeight: 4.3, trunkRadius: 0.35, lean: 0.75, barkTone: 0.36, crownWidth: 7.15,
      crownHeight: 4.85, crownSkew: 0.34, scallop: 0.96, leafHue: -1.99, leafSize: 0.8, leafSaturation: 0.44,
      leafDensity: 1.15, leafAlignment: 0.8, blossomDensity: 0.84, blossomSize: 0.21,
      petalCup: 0.66, flowerDrop: 0.32, petalHue: 262, petalLightness: 0.74, fallingPetals: 0.37,
    },
  },
  'golden-shower': {
    species: 'flowering', name: 'Gold Rain', seed: 'cassia-23', tone: '#f5bd17',
    blurb: 'Long chains of golden yellow flowers hang below glossy green leaves.',
    values: {
      trunkHeight: 3.75, trunkRadius: 0.34, lean: -0.13, crownWidth: 5.7, crownHeight: 4.25,
      puffs: 9, leafHue: 0.62, leafSize: 1, leafGravity: 0.52, leafAlignment: 0.83,
      leafSaturation: 0.5, blossomDensity: 0.61, flowerDrop: 1, petalHue: 47,
      petalSaturation: 1, petalLightness: 0.55, fallingPetals: 0.18,
    },
  },
  'white-dogwood': {
    species: 'flowering', name: 'Snow Petals', seed: 'dogwood-106', tone: '#e1dcb2',
    blurb: 'Four ivory petals frame each gold center against fresh spring greens.',
    values: {
      trunkHeight: 2.05, trunkRadius: 0.26, lean: -0.29, crownWidth: 5.4, crownHeight: 3.35,
      puffs: 8, limbs: 4, branchLevels: 3, barkTone: 0.64, leafSize: 0.87, leafHue: 0.44,
      leafAlignment: 0.9, leafSaturation: 0.48, blossomDensity: 0.47, blossomSize: 0.23,
      petalCount: 4, petalCup: 0.12, petalHue: 52, petalSaturation: 0.53, petalLightness: 0.94,
    },
  },
  'royal-poinciana': {
    species: 'flowering', name: 'Coral Table', seed: 'flame-tree-42', tone: '#eb4122',
    blurb: 'Broad, low boughs carry a fiery canopy of scarlet blooms.',
    values: {
      trunkHeight: 2.45, trunkRadius: 0.57, rootFlare: 1.59, lean: 0.54, limbs: 5,
      spread: 1.26, upBias: 0.22, crownWidth: 8.95, crownHeight: 2.5, scallop: 0.45,
      crownSkew: 0.22, leafHue: 0.84, leafSize: 0.81, leafAlignment: 0.87, leafSaturation: 0.48,
      blossomDensity: 0.77, blossomSize: 0.25, petalHue: 8, petalSaturation: 0.96,
      petalLightness: 0.59, fallingPetals: 0.15,
    },
  },
  'rainforest-giant': {
    species: 'tropical', name: 'Twin Crowns', seed: 'emergent-74', tone: '#367d39',
    blurb: 'A towering crown rises above spreading fans and tall buttresses.',
    values: {
      ...TROPICAL_BASE, trunkHeight: 4.6, trunkRadius: 0.69, crownHeight: 6.8, layerSpread: 95,
      crownWidth: 8.45, puffs: 11, limbs: 5, rootLength: 190, buttressHeight: 100, secondaryRoots: 4,
      leafDensity: 0.88, leafSize: 1.38, vines: 3, hangingRoots: 8,
    },
  },
  banyan: {
    species: 'tropical', name: 'Root Pillars', seed: 'banyan-court-15', tone: '#789331',
    blurb: 'A wide green roof rests on a colonnade of descending roots.',
    values: {
      ...TROPICAL_BASE, trunkHeight: 2.75, trunkRadius: 0.74, taper: 0.74, propRoots: 12,
      rootLength: 120, rootLobes: 5, buttressHeight: 49, crownHeight: 3.25, layerSpread: 41,
      crownWidth: 9, puffs: 12, limbs: 5, spread: 1.45, leafHue: 0.33, leafSize: 1.07,
      leafDensity: 0.86, secondaryShape: 'round', leafMix: 36, hangingRoots: 21, vines: 1, moss: 0.27,
    },
  },
  'jungle-fig': {
    species: 'tropical', name: 'Scarlet Fig', seed: 'fig-river-52', tone: '#8ba732',
    blurb: 'A leaning fig with broad leaves, ripe red fruit and trailing vines.',
    values: {
      ...TROPICAL_BASE, trunkHeight: 2.55, trunkRadius: 0.39, lean: 0.78, crownSkew: 0.49,
      rootTwist: 33, crownWidth: 5.45, crownHeight: 3.95, layerSpread: 68, puffs: 7, limbs: 3,
      leafShape: 'round', secondaryShape: 'oval', leafMix: 45, leafHue: 0.46, leafDensity: 0.48,
      fruits: 48, fruitHue: 355, vines: 3, hangingRoots: 3, fallenLeaves: 23,
    },
  },
  kapok: {
    species: 'tropical', name: 'Bristle Dome', seed: 'ceiba-91', tone: '#9dbf52',
    blurb: 'A pale tapering shaft and high, airy sprays of narrow leaflets.',
    values: {
      ...TROPICAL_BASE, trunkHeight: 4.55, trunkRadius: 0.43, taper: 0.48, rootLobes: 5,
      rootLength: 220, buttressHeight: 100, rootThickness: 128, barkTone: 0.09, barkRidge: 0.4,
      crownWidth: 8.85, crownHeight: 4.8, layerSpread: 46, puffs: 9, limbs: 4, upBias: 0.72,
      scallop: 0.88, crownSkew: -0.35, lean: 0.31,
      leafShape: 'lance', leafMix: 0, leafHue: 0.24, leafSaturation: 0.56, leafSize: 1.15,
      leafDroop: 0.18, rosetteLeaves: 9, vines: 0, moss: 0.15, hangingRoots: 0,
    },
  },
  'emerald-canopy': {
    species: 'tropical', name: 'Jade Spiral', seed: 'jade-forest-83', tone: '#168457',
    blurb: 'Glossy deep-green fans stack tightly over a slender, vine-wrapped stem.',
    values: {
      ...TROPICAL_BASE, trunkHeight: 2.35, trunkRadius: 0.35, crownHeight: 5.8, crownWidth: 4.65,
      layerSpread: 80, puffs: 8, lean: -0.24, rootLength: 135, leafHue: 1, leafSize: 1.55,
      leafMix: 51, leafGradient: -47, leafGravity: 0.46, leafFold: 0.86, leafDensity: 0.47,
      clusterColor: 13, vines: 2, hangingRoots: 0, flowers: 9,
    },
  },
  'ancient-rainforest': {
    species: 'tropical', name: 'Moss Giant', seed: 'old-growth-128', tone: '#56682e',
    blurb: 'Twisted mossy roots, gnarled limbs and an uneven crown draped in vines.',
    values: {
      ...TROPICAL_BASE, age: 82, trunkHeight: 3.15, trunkRadius: 0.68, lean: -0.55, gnarl: 0.9,
      crownSkew: -0.42, crownHeight: 5.1, layerSpread: 87, rootTwist: -41, secondaryRoots: 8,
      rootLength: 143, rootVariation: 78, barkTone: 0.74, knots: 5, propRoots: 3, hangingRoots: 15,
      leafHue: 0.51, leafSaturation: 0.53, leafGradient: 65, clusterColor: 17, leafSize: 1.42,
      vines: 4, moss: 0.78, mushrooms: 8, fallenLeaves: 46,
    },
  },
  'jade-bamboo': {
    species: 'bamboo', name: 'Jade Canes', seed: 'jade-grove-72', tone: '#598d3a',
    blurb: 'A green grove with raised collars and fine sprays of leaves.',
    values: { ...BAMBOO_BASE, caneCount: 7, caneHue: 97, caneHeight: 6.85, caneDiameter: 23, caneSpacing: 28 },
  },
  'golden-bamboo': {
    species: 'bamboo', name: 'Honey Canes', seed: 'amber-canes-41', tone: '#daad3b',
    blurb: 'Tall golden stems with clear lower sections and bright arching sprays.',
    values: {
      ...BAMBOO_BASE, caneCount: 5, caneHeight: 8.35, caneDiameter: 28, caneSegments: 12,
      caneSpacing: 42, caneFan: 34, caneHue: 46, barkTone: 0.76, sprayStart: 57,
      leafHue: 0.16, leafGradient: 39, lean: -0.22, spread: 1.04, leafSize: 1.39,
    },
  },
  'black-bamboo': {
    species: 'bamboo', name: 'Ink Stems', seed: 'ink-stems-26', tone: '#423744',
    blurb: 'A spare trio of dark violet canes with cool green leaves.',
    values: {
      ...BAMBOO_BASE, caneCount: 3, caneDiameter: 19, caneHeight: 7.4, caneSegments: 9,
      caneHue: 274, barkTone: 0.13, caneSpacing: 48, caneFan: 82, lean: 0.34,
      sprayStart: 36, leafHue: 0.94, leafSaturation: 0.48, leafGradient: -48,
      leafDensity: 0.85, spread: 0.95, upBias: 0.72, leafSize: 1.33,
    },
  },
  'dwarf-bamboo': {
    species: 'bamboo', name: 'Lime Hedge', seed: 'bamboo-thicket-55', tone: '#91ac3a',
    blurb: 'A low, spreading thicket of short canes and broad lime-green sprays.',
    values: {
      ...BAMBOO_BASE, caneCount: 13, caneHeight: 2.45, caneDiameter: 9, caneSpacing: 32,
      caneSegments: 6, caneFan: 100, sprayStart: 25, caneHue: 76, lean: 0.12,
      leafMix: 42, leafHue: 0.11, leafSize: 0.93, leafDensity: 1.48,
      spread: 1.34, upBias: 0.25, leafDroop: 0.12, gnarl: 0.58, groundProps: false,
    },
  },
  'giant-timber': {
    species: 'bamboo', name: 'Teal Towers', seed: 'timber-88', tone: '#447964',
    blurb: 'Thick blue-green culms rise in a tight stand beneath a high canopy.',
    values: {
      ...BAMBOO_BASE, caneCount: 9, caneHeight: 9.75, caneDiameter: 41, caneSegments: 9,
      caneSpacing: 31, caneFan: 24, taper: 0.64, caneHue: 164, barkTone: 0.41, sprayStart: 54,
      leafHue: 0.75, leafSize: 1.58, leafDensity: 1.46, spread: 1.23, leafGravity: 0.38,
      leafDroop: 0.7, droop: 0.62, fallenLeaves: 28,
    },
  },
  'african-baobab': {
    species: 'baobab', name: 'Pod Crown', seed: 'adansonia-47', tone: '#949947',
    blurb: 'Broad shoulders and twisting limbs tipped with small green tufts.',
    values: {
      ...BAOBAB_BASE, trunkSwell: 89, shoulderHeight: 68, leafCover: 86, seedPods: 9, knots: 2,
    },
  },
  'grandidiers-baobab': {
    species: 'baobab', name: 'Tall Goblet', seed: 'morondava-12', tone: '#c18158',
    blurb: 'A tall, smooth column with a shallow crown of sunlit leaves.',
    values: {
      ...BAOBAB_BASE, trunkHeight: 4.6, trunkRadius: 0.45, taper: 0.82, trunkSwell: 62, shoulderHeight: 94,
      barkTone: 0.8, barkRidge: 0.16, rootFlare: 0.91, crownHeight: 2.2, crownWidth: 6.25,
      gnarl: 0.34, upBias: 0.36, leafHue: 0.12, leafCover: 100, leafSize: 0.76, leafDensity: 1.66,
    },
  },
  'upside-down-tree': {
    species: 'baobab', name: 'Bare Chalice', seed: 'kalahari-63', tone: '#946147',
    blurb: 'A bare, root-like crown above a weathered, swollen trunk.',
    values: {
      ...BAOBAB_BASE, trunkHeight: 3.25, trunkRadius: 0.76, age: 70, trunkSwell: 95, shoulderHeight: 49,
      barkTone: 0.34, barkRidge: 0.54, branchLevels: 5, gnarl: 0.89, crownWidth: 8.15,
      crownHeight: 4.25, upBias: 0.74, leafCover: 0, knots: 4, rootTwist: 25, groundProps: false,
      rootLobes: 5, rootThickness: 64, rootLength: 104, rootFlare: 1.06, buttressHeight: 70,
    },
  },
  'bottle-baobab': {
    species: 'baobab', name: 'Amber Flask', seed: 'dry-valley-31', tone: '#c79442',
    blurb: 'A low rounded belly, leaning neck and ochre pods under an uneven crown.',
    values: {
      ...BAOBAB_BASE, trunkHeight: 4.05, trunkRadius: 0.61, trunkSwell: 100, shoulderHeight: 27,
      taper: 0.49, lean: 0.68, limbs: 3, crownSkew: 0.35, crownWidth: 6.7, crownHeight: 3.6,
      spread: 0.87, leafCover: 54, leafHue: -0.24, leafSize: 0.95, seedPods: 14,
      rootLength: 126, rootTwist: -27, fallenLeaves: 30, barkTone: 0.68,
    },
  },
  'cloud-juniper': {
    species: 'bonsai', name: 'Cloud Bend', seed: 'niwaki-27', tone: '#487644',
    blurb: 'An informal S curve carries tiered clouds of rich green foliage.',
    values: {
      ...BONSAI_BASE, trunkBend: 81, trunkHeight: 3.6, crownWidth: 5.55, padDepth: 48,
      puffs: 7, rootTwist: -29, knots: 1, potHue: 192,
    },
  },
  'formal-pine': {
    species: 'bonsai', name: 'Pine Ladder', seed: 'chokkan-63', tone: '#315f47',
    blurb: 'A straight tapering trunk under fine, deep-green tiers.',
    values: {
      ...BONSAI_BASE, trunkBend: 0, lean: 0, trunkHeight: 4.35, trunkRadius: 0.37,
      gnarl: 0.16, taper: 0.34, puffs: 9, limbs: 5, crownWidth: 4.7, padDepth: 29,
      crownSkew: 0, leafShape: 'lance', leafHue: 0.99, leafDensity: 1.33, leafSize: 0.79,
      leafGradient: -14, potHue: 22, potDepth: 29,
    },
  },
  'windswept-elm': {
    species: 'bonsai', name: 'Gale Sweep', seed: 'fukinagashi-82', tone: '#82993e',
    blurb: 'Slanting wood and long, one-sided pads follow a prevailing wind.',
    values: {
      ...BONSAI_BASE, trunkHeight: 2.8, trunkBend: -43, lean: 0.92, crownSkew: 0.98,
      spread: 1.27, puffs: 6, crownWidth: 5.95, leafHue: 0.25, padDepth: 22,
      leafShape: 'round', leafSize: 0.6, potHue: 214, potDepth: 19, wind: 0.38,
    },
  },
  'cascade-juniper': {
    species: 'bonsai', name: 'Cliff Drop', seed: 'han-kengai-56', tone: '#347453',
    blurb: 'A low trailing limb reaches over the lip of a deep glazed pot.',
    values: {
      ...BONSAI_BASE, trunkHeight: 2.5, trunkBend: -84, lean: -0.51, cascade: 98,
      crownSkew: -0.41, limbs: 3, puffs: 6, crownWidth: 5.2, padDepth: 39, droop: 0.69,
      leafShape: 'lance', leafSize: 0.77, leafDensity: 1.21, leafHue: 0.92,
      potHue: 201, potDepth: 80, trunkRadius: 0.34,
    },
  },
  'crimson-maple': {
    species: 'bonsai', name: 'Velvet Maple', seed: 'momiji-45', tone: '#ba3925',
    blurb: 'Copper and crimson maple leaves frame a crooked charcoal trunk.',
    values: {
      ...BONSAI_BASE, trunkBend: 46, trunkHeight: 2.95, lean: -0.41, puffs: 9,
      crownWidth: 5.6, crownSkew: -0.19, padDepth: 78, leafShape: 'maple', leafSize: 0.93,
      leafHue: -0.92, leafSaturation: 0.91, clusterColor: 10, leafGradient: 42, barkTone: 0.12,
      potHue: 173, potDepth: 21,
    },
  },
  'blossom-plum': {
    species: 'bonsai', name: 'Plum Mist', seed: 'ume-90', tone: '#dc859d',
    blurb: 'Blush-pink blossoms on rounded pads above a gently sloping trunk.',
    values: {
      ...BONSAI_BASE, trunkHeight: 2.7, trunkBend: -63, trunkRadius: 0.33, lean: 0.63,
      crownWidth: 4.65, limbs: 3, puffs: 5, padDepth: 86, crownSkew: 0.24,
      leafShape: 'round', leafHue: 0.49, leafSize: 0.68, flowers: 82, potHue: 279, potDepth: 34,
    },
  },
  'red-mangrove': {
    species: 'mangrove', name: 'Rust Arches', seed: 'rhizophora-38', tone: '#a65439',
    blurb: 'Russet stilts divide beneath a dense green crown with hanging seedlings.',
    values: {
      ...MANGROVE_BASE, stiltHeight: 43, rootArch: 71, forkHeight: 53, propagules: 16,
      leafSize: 0.83, crownHeight: 3.55, layerSpread: 41,
    },
  },
  'tidal-arches': {
    species: 'mangrove', name: 'High Stilts', seed: 'channel-191', tone: '#639664',
    blurb: 'High, open arches lift a narrow crown well above the tide line.',
    values: {
      ...MANGROVE_BASE, trunkHeight: 4.6, trunkRadius: 0.38, stiltHeight: 69, rootArch: 88,
      rootLobes: 5, secondaryRoots: 3, rootLength: 91, rootTwist: -4, forkHeight: 25, rootThickness: 109,
      crownWidth: 4.55, crownHeight: 4.45, layerSpread: 78, puffs: 7, barkTone: 0.74,
      leafShape: 'lance', leafHue: 0.96, leafSize: 1.04, moss: 0.53,
    },
  },
  'saltwind': {
    species: 'mangrove', name: 'Low Tide', seed: 'windward-76', tone: '#9aa448',
    blurb: 'A leaning trunk and low windswept canopy above long, sloping roots.',
    values: {
      ...MANGROVE_BASE, trunkHeight: 3.3, trunkRadius: 0.34, lean: -0.96, crownSkew: -0.97,
      stiltHeight: 29, rootArch: 13, rootLobes: 5, secondaryRoots: 4, rootLength: 142,
      rootTwist: -22, rootVariation: 79, rootThickness: 112, crownHeight: 2.4, crownWidth: 6.8,
      puffs: 6, layerSpread: 43, leafHue: 0.11, leafDensity: 0.69, barkTone: 0.69, wind: 0.65,
    },
  },
  'buttonwood': {
    species: 'mangrove', name: 'Copper Tripod', seed: 'cay-54', tone: '#89ad59',
    blurb: 'A compact island tree with round leaves, low forks and a few stout stilts.',
    values: {
      ...MANGROVE_BASE, trunkHeight: 2.35, trunkRadius: 0.33, stiltHeight: 32, rootArch: 49,
      rootLobes: 4, rootLength: 94, secondaryRoots: 2, rootThickness: 116, rootTwist: 19,
      crownWidth: 3.6, crownHeight: 2.85, puffs: 5, layerSpread: 55, leafShape: 'round',
      leafSize: 0.65, leafDensity: 0.74, leafHue: 0.37, leafSaturation: 0.47, groundProps: true,
    },
  },
  'estuary-elder': {
    species: 'mangrove', name: 'Root Tangle', seed: 'brackish-318', tone: '#406747',
    blurb: 'An old, mossy tangle of twisting roots beneath a broad, layered canopy.',
    values: {
      ...MANGROVE_BASE, age: 76, trunkHeight: 4.1, trunkRadius: 0.52, lean: 0.53, gnarl: 0.84,
      stiltHeight: 45, rootArch: 57, rootLobes: 9, rootLength: 109, rootThickness: 76, rootTwist: 36,
      secondaryRoots: 11, forkHeight: 71, barkTone: 0.28, moss: 0.75, knots: 3, vines: 2,
      hangingRoots: 8, propagules: 11, crownWidth: 7.85, crownHeight: 4.45, layerSpread: 73,
      puffs: 11, leafHue: 0.89, leafSize: 1.03, leafDensity: 0.76, leafGradient: 5, leafSaturation: 0.47,
    },
  },
  'orchard-apple': {
    species: 'fruit', name: 'Apple Fringe', seed: 'pippin-38', tone: '#c43827',
    blurb: 'Pairs of red apples hang beneath a rounded green crown.',
    values: {
      ...FRUIT_BASE, fruitShape: 'apple', fruitSize: 19, fruitHue: 2, fruitCluster: 2,
      stemLength: 60, knots: 1, leafShape: 'round', secondaryShape: 'oval', leafMix: 58,
    },
  },
  'golden-pear': {
    species: 'fruit', name: 'Pear Spire', seed: 'beurre-74', tone: '#dfb837',
    blurb: 'A slender upright tree with yellow pears and narrow leaves.',
    values: {
      ...FRUIT_BASE, trunkHeight: 2.7, trunkRadius: 0.31, lean: -0.16, crownWidth: 4.3,
      crownHeight: 5.25, puffs: 9, limbs: 3, upBias: 0.78, spread: 0.78, leafShape: 'lance',
      leafSize: 0.86, leafHue: 0.82, fruitShape: 'pear', fruitHue: 46, fruitCluster: 1,
      fruits: 33, fruitSize: 16, stemLength: 65, ripeness: 87,
    },
  },
  'valencia-orange': {
    species: 'fruit', name: 'Citrus Bells', seed: 'valencia-13', tone: '#e97814',
    blurb: 'A low, dense citrus canopy carrying bunches of bright oranges.',
    values: {
      ...FRUIT_BASE, trunkHeight: 1.5, trunkRadius: 0.29, crownHeight: 3.1, crownWidth: 4.6,
      puffs: 7, gnarl: 0.34, leafHue: 0.91, leafSaturation: 0.56, leafDensity: 1.24, leafSize: 0.66,
      leafGradient: 8, fruitShape: 'orange', fruitHue: 27, fruitSize: 16, fruits: 54,
      fruitCluster: 2, stemLength: 45,
    },
  },
  'lemon-grove': {
    species: 'fruit', name: 'Lemon Lean', seed: 'amalfi-509', tone: '#efd633',
    blurb: 'Sun-yellow lemons and scattered blossoms on a leaning tree.',
    values: {
      ...FRUIT_BASE, trunkHeight: 2.3, trunkRadius: 0.28, lean: 0.71, crownSkew: 0.49, limbs: 3,
      crownHeight: 3.25, crownWidth: 5.25, puffs: 6, scallop: 0.66, leafHue: 0.66,
      leafShape: 'lance', leafSize: 0.84, leafDensity: 0.82, fruitShape: 'lemon',
      fruitSize: 15, fruitHue: 53, stemLength: 90, fruitCluster: 2, fruits: 40, flowers: 12,
    },
  },
  'sweet-cherry': {
    species: 'fruit', name: 'Cherry Rim', seed: 'morello-62', tone: '#a72040',
    blurb: 'Long stems split into cherry clusters below wide spreading branches.',
    values: {
      ...FRUIT_BASE, trunkHeight: 2.55, trunkRadius: 0.39, lean: -0.36, barkTone: 0.16,
      crownWidth: 6.85, crownHeight: 2.95, puffs: 10, limbs: 5, spread: 1.27, droop: 0.56,
      leafHue: 0.34, leafSize: 0.72, fruitShape: 'cherry', fruits: 60, fruitHue: 348,
      fruitSize: 13, fruitCluster: 3, stemLength: 195, flowers: 7,
    },
  },
  'damson-plum': {
    species: 'fruit', name: 'Plum Drops', seed: 'damson-45', tone: '#743faa',
    blurb: 'Deep violet plums among uneven layers of olive foliage and old wood.',
    values: {
      ...FRUIT_BASE, age: 69, trunkHeight: 2.15, trunkRadius: 0.44, lean: -0.49, knots: 3,
      gnarl: 0.86, moss: 0.58, rootTwist: -28, crownSkew: -0.34, crownWidth: 5.35, crownHeight: 4.3,
      puffs: 7, scallop: 0.73, leafHue: 0.21, leafSaturation: 0.49, leafSize: 0.83,
      fruitShape: 'plum', fruitSize: 17, fruits: 52, fruitHue: 273, fruitCluster: 4, stemLength: 100,
    },
  },
  'crystal-bloom': {
    species: 'fantasy', name: 'Frost Shards', seed: 'geode-21', tone: '#a680ff',
    blurb: 'Amethyst leaves studded with sprays of luminous ice.',
    values: {
      ...FANTASY_BASE, canopyHue: 268, glowHue: 189, glow: 61, crystals: 24, leafShape: 'lance',
      crownWidth: 5.8, crownHeight: 4.1, leafSize: 1.08, puffs: 8, spiral: -42, runes: 4,
    },
  },
  'moonlit-willow': {
    species: 'fantasy', name: 'Blue Rain', seed: 'selene-53', tone: '#668cff',
    blurb: 'Blue curtains and pale lights beneath a bowed silver trunk.',
    values: {
      ...FANTASY_BASE, fantasyForm: 'veil', canopyHue: 214, glowHue: 191, glow: 55, spiral: 16,
      trunkHeight: 4.1, barkTone: 0.14, puffs: 7, droop: 0.78, crownWidth: 8, crownHeight: 3.15,
      leafDensity: 1.14, leafSize: 0.97, wisps: 86, runes: 2, clusterColor: 16,
    },
  },
  'enchanted-oak': {
    species: 'fantasy', name: 'Fairy Ring', seed: 'faerie-08', tone: '#80b849',
    blurb: 'A stout mossy oak with golden markings and a ring of mushrooms.',
    values: {
      ...FANTASY_BASE, canopyHue: 96, glowHue: 43, glow: 24, spiral: 12, trunkRadius: 0.69,
      trunkHeight: 2.65, crownWidth: 8.35, crownHeight: 3.8, limbs: 5, leafShape: 'round',
      moss: 0.51, mushrooms: 10, vines: 3, wisps: 52, leafSize: 1.35, backdrop: 'warm',
    },
  },
  'spirit-tree': {
    species: 'fantasy', name: 'Mint Veil', seed: 'aether-13', tone: '#58f3d9',
    blurb: 'A tall turquoise veil with floating lights and trailing roots.',
    values: {
      ...FANTASY_BASE, fantasyForm: 'veil', trunkHeight: 4.55, trunkRadius: 0.34, canopyHue: 164,
      glowHue: 153, glow: 87, puffs: 5, crownWidth: 4.55, crownHeight: 4.9, droop: 0.24,
      hangingRoots: 9, spiral: -65, runes: 5, wisps: 116, leafSaturation: 0.61, barkTone: 0.08,
    },
  },
  'crimson-elder': {
    species: 'fantasy', name: 'Flame Horns', seed: 'ember-93', tone: '#ed375f',
    blurb: 'A windswept scarlet crown and smoldering amber shards.',
    values: {
      ...FANTASY_BASE, canopyHue: 343, glowHue: 21, glow: 37, crystals: 8, trunkRadius: 0.55,
      lean: -0.85, crownSkew: -0.78, crownWidth: 7.5, crownHeight: 3, gnarl: 0.92,
      spiral: -44, rootTwist: -54, leafShape: 'lance', leafSaturation: 1.13, wisps: 68,
    },
  },
  'glowing-mushroom': {
    species: 'fantasy', name: 'Candy Cap', seed: 'mycelium-07', tone: '#f066b8',
    blurb: 'A giant rose cap scattered with luminous spots above glowing gills.',
    values: {
      ...FANTASY_BASE, fantasyForm: 'cap', trunkHeight: 2.85, trunkRadius: 0.62, taper: 0.67,
      barkTone: 0.02, barkRidge: 0.15, canopyHue: 325, glowHue: 43, glow: 67, spiral: 28,
      crownWidth: 6.1, crownHeight: 4, mushrooms: 12, runes: 0, rootLength: 108, wisps: 72, buttressHeight: 0,
    },
  },
  'arcane-spiral': {
    species: 'fantasy', name: 'Violet Coil', seed: 'helix-42', tone: '#eb8cff',
    blurb: 'A coiled trunk carries a compact violet crown and pink crystals.',
    values: {
      ...FANTASY_BASE, trunkHeight: 4.6, trunkRadius: 0.33, canopyHue: 283, glowHue: 321,
      glow: 54, spiral: 100, crownWidth: 3.65, crownHeight: 2.45, puffs: 6, leafSize: 0.84,
      rootTwist: 68, runes: 6, crystals: 11, wisps: 48, limbs: 2,
    },
  },
  'world-tree': {
    species: 'fantasy', name: 'Sunset Gold', seed: 'atlas-88', tone: '#ecb73f',
    blurb: 'A vast golden canopy over sweeping buttresses and aerial roots.',
    values: {
      ...FANTASY_BASE, canopyHue: 34, glowHue: 47, glow: 43, trunkHeight: 4.3, trunkRadius: 0.78,
      taper: 0.8, rootLength: 184, rootLobes: 10, secondaryRoots: 12, buttressHeight: 95,
      crownWidth: 9, crownHeight: 6.4, limbs: 5, hangingRoots: 18, spiral: 21, leafSize: 1.55,
      runes: 5, wisps: 105, clusterColor: 9, leafSaturation: 1.12,
    },
  },
  saguaro: {
    species: 'cactus', name: 'Triple Prong', seed: 'sonora-18', tone: '#538947',
    blurb: 'A tall fluted column with upturned arms and pale gold spines.',
    values: {
      ...CACTUS_BASE, cactusForm: 'arms', stemCount: 3, cactusHue: 117, ribCount: 12,
      ribDepth: 54, spineDensity: 64, spineLength: 7, spread: 1.22,
    },
  },
  'prickly-pear': {
    species: 'cactus', name: 'Coral Pads', seed: 'opuntia-21', tone: '#8ca441',
    blurb: 'Stacks of flat green pads tipped with vivid coral flowers.',
    values: {
      ...CACTUS_BASE, cactusForm: 'pad', stemCount: 11, trunkHeight: 3.35, trunkRadius: 0.49,
      cactusHue: 88, ribCount: 12, ribDepth: 9, spread: 1.18, gnarl: 0.71, spineDensity: 46,
      spineLength: 5, cactusBlooms: 5, cactusBloomSize: 22, petalHue: 353,
    },
  },
  'golden-barrel': {
    species: 'cactus', name: 'Sun Cushion', seed: 'echino-49', tone: '#b9aa39',
    blurb: 'A round, deeply pleated barrel with golden spines and a sunny flower crown.',
    values: {
      ...CACTUS_BASE, cactusForm: 'barrel', stemCount: 1, trunkHeight: 1.35, trunkRadius: 0.78,
      cactusHue: 85, lean: 0, ribCount: 17, ribDepth: 59, spineDensity: 97, spineLength: 10,
      cactusBlooms: 6, cactusBloomSize: 16, petalHue: 39,
    },
  },
  'organ-pipe': {
    species: 'cactus', name: 'Teal Pipes', seed: 'baja-104', tone: '#419479',
    blurb: 'A grove of slim, blue-green columns with staggered rounded tips.',
    values: {
      ...CACTUS_BASE, cactusForm: 'pipes', stemCount: 12, trunkHeight: 4.35, trunkRadius: 0.28,
      cactusHue: 159, ribCount: 8, ribDepth: 54, spineDensity: 38, spineLength: 5, spread: 0.86,
      gnarl: 0.83, groundProps: true,
    },
  },
  'rose-pincushion': {
    species: 'cactus', name: 'Pink Crowns', seed: 'mammillaria-32', tone: '#db638e',
    blurb: 'A cluster of moss-green domes scattered with bright pink blooms.',
    values: {
      ...CACTUS_BASE, cactusForm: 'barrel', stemCount: 7, trunkHeight: 1.55, trunkRadius: 0.64,
      cactusHue: 134, ribCount: 13, ribDepth: 33, spineDensity: 80, spineLength: 7,
      spread: 1.04, cactusBlooms: 8, cactusBloomSize: 24, petalHue: 329,
    },
  },
  'desert-rosette': {
    species: 'cactus', name: 'Agave Star', seed: 'azure-76', tone: '#518f9d',
    blurb: 'A spiral of thick, pointed blue succulent blades with serrated edges.',
    values: {
      ...CACTUS_BASE, cactusForm: 'rosette', stemCount: 23, trunkHeight: 1.95, trunkRadius: 0.34,
      cactusHue: 176, ribCount: 6, ribDepth: 25, spineDensity: 79, spineLength: 5, spread: 0.96,
    },
  },
  'copper-willow': {
    species: 'willow',
    name: 'Rust Fringe',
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
  'coconut-palm': 'thumbs/v23/coconut-palm.webp',
  'trade-wind-palm': 'thumbs/v23/trade-wind-palm.webp',
  'silver-palm': 'thumbs/v23/silver-palm.webp',
  'golden-palm': 'thumbs/v23/golden-palm.webp',
  'emerald-giant': 'thumbs/v23/emerald-giant.webp',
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
  'rainforest-giant': 'thumbs/v14/rainforest-giant.webp',
  banyan: 'thumbs/v14/banyan.webp',
  'jungle-fig': 'thumbs/v14/jungle-fig.webp',
  kapok: 'thumbs/v14/kapok.webp',
  'emerald-canopy': 'thumbs/v14/emerald-canopy.webp',
  'ancient-rainforest': 'thumbs/v14/ancient-rainforest.webp',
  'jade-bamboo': 'thumbs/v15/jade-bamboo.webp',
  'golden-bamboo': 'thumbs/v15/golden-bamboo.webp',
  'black-bamboo': 'thumbs/v15/black-bamboo.webp',
  'dwarf-bamboo': 'thumbs/v15/dwarf-bamboo.webp',
  'giant-timber': 'thumbs/v15/giant-timber.webp',
  'african-baobab': 'thumbs/v16/african-baobab.webp',
  'grandidiers-baobab': 'thumbs/v16/grandidiers-baobab.webp',
  'upside-down-tree': 'thumbs/v16/upside-down-tree.webp',
  'bottle-baobab': 'thumbs/v16/bottle-baobab.webp',
  'cloud-juniper': 'thumbs/v17/cloud-juniper.webp',
  'formal-pine': 'thumbs/v17/formal-pine.webp',
  'windswept-elm': 'thumbs/v17/windswept-elm.webp',
  'cascade-juniper': 'thumbs/v17/cascade-juniper.webp',
  'crimson-maple': 'thumbs/v17/crimson-maple.webp',
  'blossom-plum': 'thumbs/v17/blossom-plum.webp',
  'red-mangrove': 'thumbs/v18/red-mangrove.webp',
  'tidal-arches': 'thumbs/v18/tidal-arches.webp',
  saltwind: 'thumbs/v18/saltwind.webp',
  buttonwood: 'thumbs/v18/buttonwood.webp',
  'estuary-elder': 'thumbs/v18/estuary-elder.webp',
  'orchard-apple': 'thumbs/v19/orchard-apple.webp',
  'golden-pear': 'thumbs/v19/golden-pear.webp',
  'valencia-orange': 'thumbs/v19/valencia-orange.webp',
  'lemon-grove': 'thumbs/v19/lemon-grove.webp',
  'sweet-cherry': 'thumbs/v19/sweet-cherry.webp',
  'damson-plum': 'thumbs/v19/damson-plum.webp',
  saguaro: 'thumbs/v20/saguaro.webp',
  'crystal-bloom': 'thumbs/v21/crystal-bloom.webp',
  'moonlit-willow': 'thumbs/v21/moonlit-willow.webp',
  'enchanted-oak': 'thumbs/v21/enchanted-oak.webp',
  'spirit-tree': 'thumbs/v21/spirit-tree.webp',
  'crimson-elder': 'thumbs/v21/crimson-elder.webp',
  'glowing-mushroom': 'thumbs/v21/glowing-mushroom.webp',
  'arcane-spiral': 'thumbs/v21/arcane-spiral.webp',
  'world-tree': 'thumbs/v21/world-tree.webp',
  'prickly-pear': 'thumbs/v20/prickly-pear.webp',
  'golden-barrel': 'thumbs/v20/golden-barrel.webp',
  'organ-pipe': 'thumbs/v20/organ-pipe.webp',
  'rose-pincushion': 'thumbs/v20/rose-pincushion.webp',
  'desert-rosette': 'thumbs/v20/desert-rosette.webp',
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

// Append illustrated presets so existing number shortcuts keep their positions.
for (const [key, name, source, values] of studies) {
  const base = PRESETS.find(item => item.id === source);
  const id = `study-${key}`;
  const params = { ...base.params, ...values, groundProps: true, backdrop: 'studio' };
  PRESETS.push({
    ...base, id, name, blurb: `${name} · Illustrated reference`,
    thumbnail: `thumbs/v22/${id}.webp`,
    params: { ...params, ...studyModifiers(params) },
  });
}

/** Built-ins for one family, in rail order. */
export function presetsForSpecies(species) {
  return PRESETS.filter(preset => preset.species === species);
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
  if (type === 'options') return rng.pick(PARAM_META[key].options.filter(item => item.value !== current)).value;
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
  if ([true, 1, 'on', 'true'].includes(input.illustrated)) Object.assign(params, studyModifiers(params));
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
  // Older compact links could toggle the former style relative to a preset.
  if (query.has('illustrated')) {
    const original = studies.find(([key]) => `study-${key}` === preset.id);
    if (original) {
      const [, , source, values] = original;
      Object.assign(params, getPreset(source).params, values, { groundProps: true, backdrop: 'studio' });
    }
  }
  if (query.has('seed')) params.seed = sanitizeSeed(query.get('seed'));
  for (const key of Object.keys(PARAM_META)) {
    if (key !== 'species' && key !== 'voxelPreview' && query.has(key)) {
      params[key] = clampParam(key, query.get(key));
    }
  }
  if (['true', 'on', '1'].includes(query.get('illustrated'))) Object.assign(params, studyModifiers(params));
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
