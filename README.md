# CanopyTree — Procedural Tree Studio

**[canopytree.sleakgames.com](https://canopytree.sleakgames.com)** — the live studio.

A browser-based, deterministic **stylized tree generator** built with three.js and Vite.
Every tree is produced from a seed plus a small set of shape parameters: buttressed
trunk, forked limbs, rounded leaf clusters, star-shaped leaf rosettes, and a warm
studio backdrop. Look, tune, share, and export it as PNG or GLB.

![The CanopyTree studio: a seeded tree on the lit stage, advanced controls on the right, and the preset rail along the bottom](docs/canopytree-screenshot.png)

*The CanopyTree studio — seeded tree on the lit stage, advanced controls on the right,
and the preset rail along the bottom.*

## Features

- **Seeded & deterministic** — the same seed + parameters always produce the same tree.
- **Live controls** — trunk, limbs, crown, leaves, and scene sliders rebuild the tree
  in place (typically 60–160 ms).
- **Three tree families** — Broadleaf, Conifer, and Palm, each with its own skeleton
  and foliage: a forking trunk under rounded leaf masses, a straight leader hung with
  whorled needles, or a bare ringed trunk under arching fronds. Species chips above the
  Looks rail switch families, and the rail filters to that family's looks.
- **Fifteen presets** — eight broadleaf looks (Reference Oak, Silver Maple, Lush
  Broadleaf, Young Sapling, Windblown, Bonsai, Autumn, Cherry Blossom), five conifers
  (Silver Spruce, Blue Fir, Alpine Fir, Golden Spruce, Cedar Spire), and two palms
  (Coconut Palm, Date Palm), each with its own seed and palette. Preset cards use
  pre-rendered thumbnails, so the first load only grows the tree on stage.
- **Instanced foliage** — thousands of individually curved, textured leaf cards arranged
  in rosettes, with per-leaf color variation, a wind shader, and quality-based LOD.
  The same wind drives a slow cantilever sway across the trunk and limbs, so the wood
  moves with the canopy instead of standing still under it.
- **Studio scene** — warm-gray gradient backdrop, three-point lighting, soft baked
  contact shadows, orbit/pan/zoom controls, optional turntable, and auto-framing.
- **Exports** — PNG at fixed standard sizes (Square 1K/2K/4K, 16:9 1080p/1440p/4K,
  or Match view), with an optional transparent background, plus binary glTF (`.glb`)
  with baked leaf instances and an optional skinned wind loop.
- **Share links** — the full parameter state is encoded in the URL hash, so a copied
  link reproduces the exact tree. The address bar is never updated while you tune,
  and an opened share link is cleaned back to the site URL after it loads.
- **View settings** — hide the foliage or the wood to inspect structure, or switch the
  stage to flat gray or wireframe shading. These are preview-only and never affect
  exports, presets, or share links.
- **Ground details** — on by default, the eye menu on the left stage rail adds three
  planted islands around the base, each mixing grass tufts with a stone or two, so the
  tree reads at scale from any orbit. It is scene furniture only, not part of the tree
  geometry or GLB exports; turn it off for the plain studio stage, and transparent PNGs
  hide it with the floor.
- **Responsive UI** — fixed side panel on desktop and tablet, a bottom-sheet drawer on
  phones and short landscape viewports, collapsible controls, keyboard shortcuts, and
  a help guide.

## Quick start

Open the hosted app at **[canopytree.sleakgames.com](https://canopytree.sleakgames.com)**,
or run it locally:

```bash
npm install
npm run dev      # http://127.0.0.1:5173
```

Production build:

```bash
npm run build    # output in dist/
npm run preview  # serve the production build
```

Requires Node 20+ and a WebGL2-capable browser. `vite.config.js` pins the dev server
to `127.0.0.1:5173`.

## Using the studio

- **Seed** — edit the seed text to jump to a specific tree, use the refresh button to
  regenerate the same seed, or press the dice for a new seed.
- **Sliders** — the Customize panel is the advanced control set: its tabs cover trunk,
  limbs, crown, leaves, voxel, and scene. **Leaf alignment** under Leaves controls how
  tightly the foliage follows one canopy shell versus each clump fanning out on its
  own, and **Leaf gravity** sags the blades toward the ground. The **coverage** sliders
  next to droop, curl, fold, alignment, and gravity choose what share of leaves
  receives each effect; the rest keep the untouched blade shape.
- **Presets** — pick a species chip above the bottom rail, then a look (or keys
  `1`–`9` within the active family). **Surprise me** rolls a new seed inside that same
  species, so a conifer slot stays a conifer and a palm stays a palm. Parameters can
  then be tuned freely.
- **Save / import** — **Save** sits at the right of the species chip row and stores the
  current seed, shape, foliage, and scene as a named look in this browser. Saved looks
  sit after the built-ins, can be deleted from their card, and can be downloaded as
  JSON. **Import** lives in the top bar next to **Export** and reads a single preset, a
  list, or a downloaded library from a JSON file, so looks move between devices.
- **View** — the vertical View rail on the left side of the stage starts collapsed;
  expand it from the floating chevron handle. Its eye icon opens the visibility menu
  for **Leaves**, **Branches**, and **Ground details**, and the shading icon switches
  between **Natural**, **Gray** (untextured clay), and **Wireframe**. Hiding leaves also hides the dark canopy core, so the
  branch structure reads clearly. Modes are preview-only: they do not change parameters, presets, URLs,
  or exported files, and the choice is remembered separately in the browser.
- **Voxelize** — the **Voxel** tab turns the trunk and selected branch levels into one
  solid volume and remeshes it, so every branch join is seamless. **Voxelize depth**
  chooses how many branch levels join the pass; deeper twigs stay as smooth tubes.
  **Voxel resolution** controls the volume detail (up to 256), while **Mesh resolution**
  sets the output remesh density independently: 1.0 keeps the full marching-cubes
  surface and values down to 0.05 produce a very light decimated asset. **Show voxel
  grid** previews the raw blocky shell; it is a diagnostic view and never reaches
  exports. The preview shows the voxelized core; deeper branch levels are preserved as
  smooth tubes and stay out of that view.
- **Collapse** — the chevron at the right of the species/Save row folds the preset
  rail away while keeping the category chips and Save visible. The close button in the
  top-right of the controls panel collapses it on desktop to a floating **Tune**
  button; on mobile the same button closes the bottom sheet. Both states are remembered
  in the browser.
- **Theme** — the sun/moon button flips the interface and the canvas between light and
  dark. Each backdrop has a light and a dark palette, so the stage follows the
  surrounding chrome; the choice is remembered in the browser.
- **Share** — copies a URL containing the seed and every non-default parameter. The
  address bar itself stays on the clean site URL; the encoded state is only written
  into the link that gets copied.
- **Export** — PNG renders at a fixed standard size: Square 1024/2048/4096,
  16:9 1920×1080 / 2560×1440 / 3840×2160, or Match view (fixed width, current viewport
  aspect). Square 2048×2048 is the default. The PNG panel's **Framing** choice keeps
  the **Current view** or uses **Center tree**, which fits the tree like the `F` key
  and then restores your live camera. Captures freeze the wind at rest, so the same
  seed and framing always produce the same image. GLB exports the tree geometry and
  materials only (no backdrop or shadow planes), with an optional wind animation.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `R` | Regenerate with the same seed |
| `S` | New random seed |
| `F` | Frame the tree |
| `H` | Hide / show the interface |
| `T` | Toggle turntable |
| `1`–`9` | Switch presets within the active species |
| `E` | Open export |
| `L` | Show / hide leaves |
| `B` | Show / hide branches |
| `G` | Toggle gray shading |
| `W` | Toggle wireframe |
| `?` | Open the guide |
| `Alt` + `←` / `→` | Walk the seed history |
| `Esc` | Close modals / mobile panel |

## How a tree is generated

The pipeline lives in `src/tree/` and is intentionally separated into stages:

1. **Seed & streams** (`src/rng.js`, `src/noise.js`)
   A string seed is hashed into a 32-bit state for a mulberry32 generator. Each
   subsystem gets an independent stream with `rng.fork(label)`, so changing the bark
   seed never reshuffles foliage. Value noise and FBM provide organic variation.

2. **Skeleton** (`src/tree/skeleton.js`)
   `buildSkeleton` dispatches on the `species` parameter. Broadleaf builds a
   Catmull-Rom trunk with a flared, lobed base and a forked top. Recursive limbs are
   grown from the fork with spread, upward bias, droop, and gnarl controls. Fork
   orientation, limb spacing, length, radius, and child count are all drawn from the
   seed, with one limb growing as a mild leader, so every seed gives a different
   structure on every azimuth rather than a staged front view. The crown is a seeded
   golden-angle spiral of up to 12 ellipsoid clusters (`createCrownLayout`); the
   `puffs` parameter selects how many. Each cluster gets satellite lobes that break
   the silhouette into rounded clouds, and the spiral packs them evenly around the
   trunk so the canopy stays full from front, side, and back. The skeleton also
   exports branch tips (used for bright outer rosettes) and fork-window data.
   Conifer instead grows a single leader to about 1.7× the trunk-height slider, then
   hangs whorls of short branches at evenly spaced heights. Whorl count comes from
   **Branch depth** (6–14), branches per whorl from **Main limbs**, and each whorl is
   offset by the golden angle so rings never line up. Lower whorls grow side sprays;
   the crown is a cone envelope with no clusters and no fork sleeve.
   Palm grows a slender, slightly leaning ringed column at about 1.8× the slider and
   stops there — no limbs. It reuses the shared Catmull-Rom trunk generator with a
   gentle S-curve, a banded 10×36 profile, and the root-sleeve pipeline; its crown is a
   minimal envelope used for framing, while the fronds themselves are generated from
   the trunk tip.

3. **Bark** (`src/tree/bark.js`)
   A hand-built 40×96 trunk mesh keeps buttress lobes locked to world-space angles.
   The trunk closes into a small dome and every branch tube starts well inside its
   parent, so no end cap is ever visible. Each tube also swells where it breaks
   through its parent. At the primary fork, a marching-cubes patch polygonises a
   smooth union of the trunk and limb centre lines and is inset slightly: it
   hides inside the tubes everywhere except the concave crotch, where the union
   bulges above the bark. There it meets the original surfaces from underneath,
   so the branch roots flow into the trunk as one continuous piece of wood
   without a collar or an exposed seam. Conifers skip that patch (their whorls
   join the leader at many heights) but keep the root sleeve.
   Bark geometry adds carved ridges around the trunk and branches. The base is a
   second marching-cubes skin: a smooth implicit union of the lower trunk and
   several root-toe chains. It follows the same carved ridges and sits a few
   millimetres inside them, so each buttress grows out of the trunk as one
   continuous surface. The finished bark is sliced at the contact plane, so the
   toes end in a flat, planted footprint rather than a rounded bulb. A soft-edged
   studio floor hides the buried ends and fades into the backdrop so the roots meet
   a surface instead of ending in a hem. A
   procedural 512×1024 grayscale texture supplies fiber, cracks, and grain,
   tinted by an HSL bark color and reused as a bump map. Vertex colors darken
   crevices and brighten exposed ridges. Palms share the same trunk generator at a
   lighter 10×36 resolution: the vertical furrows become irregular band bulges, and a
   seamless fine-grain detail map supplies vertical fibre, small cracks, lenticels, and
   tonal mottling. The leaf-scar bands stay geometric and vertex-colored, and the map
   tiles exactly twice around the column with wrap-copied edge columns and
   `RepeatWrapping`, so there is no painted seam. The shared root sleeve gets a deeper
   palm inset and a larger flare, giving the rounded buttress toes without the collar
   that a thin column would otherwise expose. The branching species' map uses mirrored
   wrapping, which hides the painted tile seam that would otherwise band across the
   trunk.
   The optional **Voxelize wood** pass (`src/tree/voxelize.js`) rasterizes the
   trunk and the chosen branch levels into a solid volume, flood-fills the air,
   and reconstructs the surface with marching cubes. A `three-mesh-bvh` tree
   refines the distance field near the skin, and deeper branches stay as authored
   tubes. The remesh uses a continuous cylindrical bark mapping so its grain has
   no patchwork seams.

4. **Foliage** (`src/tree/foliage.js`)
   Leaves are instanced curved cards mapped with a painted ovate-leaf texture
   (silhouette in alpha). The card mesh is segmented, cupped across its width with
   a lengthwise tip bend (**Leaf curl**), and a base-pinned progressive bend
   (**Leaf fold**) that swings the blade away from the branch while its attached
   base row stays fixed, so blades read as shaped foliage rather than flat decals.
   Rosettes are area-distributed over each crown lobe with a
   golden-angle spiral; buried points and a window in front of the fork are culled so
   clusters read as separate masses and the limbs stay visible. Per-instance colors
   combine height, surface direction, sun angle, cluster occlusion, and hue jitter.
   A wind shader bends each blade; sparse outer-tip rosettes brighten the silhouette.
   A dark canopy core fills the remaining gaps with shaded leaf texture. Its lobes
   are noise-displaced, with rebuilt normals, so a seam between clumps reads as more
   foliage instead of a smooth dark ball, and the painted core texture follows the
   leaf hue so autumn trees do not leak green through the gaps. The core also has a
   matching opening at the fork so limbs read against real depth. The **Leaf
   alignment** slider blends each rosette from its own clump normal toward one
   smoothed crown shell and relaxes the orientation jitter, giving a spectrum from
   loose, random foliage to a neatly combed canopy. **Leaf gravity** then tips each
   blade's length axis toward the ground while its base stays attached, so the crown
   can hang heavily without reshuffling the leaf layout. Each of droop, curl, fold,
   alignment, and gravity also has a **coverage** slider that applies it to a
   deterministic share of the leaves, so part of the crown can keep the untouched
   shape. Curl and fold coverage split the foliage into up to four instanced shape
   variants.

   Conifers wrap their foliage around the trunk instead of following branches.
   Every whorl becomes a tier with three concentric rings of leaf anchors: an inner
   filler, a middle mass, and an outer skirt that hangs lower than the tier above.
   Leaves use a **sculpted strap blade** rather than a flat card: real geometry with a
   narrow stem, broad middle, sharp tip, V-fold across the width, and a lengthwise arc
   that curls the tip down. Anchors carry the cone's surface normal plus an outward
   flow, so the blades shingle over each other into cascading tiers; shrinking apex
   rings close the leader in leaves. The lowest tier starts about a third of the way
   up, leaving the flared trunk and the ground props visible. **Gnarl** doubles as the
   conifer irregularity dial: it nudges whorl spacing, tier reach, branch length, leaf
   ring shape, and the occasional missing bough, so the tree stops reading as a
   perfectly stacked cone. A dark inner cone fills the space behind the boughs, so gaps
   between tiers read as shaded foliage instead of see-through holes.

   Palms skip instanced cards entirely. `src/tree/fronds.js` builds one merged low-poly
   frond mesh with a bare petiole, smooth blade normals around a raised rachis, plus a
   separate five-coconut bunch with its own brown material. A rosette of short young
   spear leaves closes the crown centre, and the bunch hangs at the crown front like the
   reference. The crown sits directly on a closed, domed bark top — no separate
   crownshaft. There is no frond texture map and no canopy core: per-vertex colour and
   smooth frond normals keep the blades soft while the outline stays low-poly. **Leaf
   masses** sets the frond count, and **Crown width**, **Leaf size**, and **Leaf droop**
   set reach, blade width, and arch.

5. **Assembly** (`src/tree/generate.js`)
   Bark, core, and instanced leaves are grouped, bounded, and measured. Every rebuild
   disposes the previous geometry, materials, and textures to avoid GPU leaks.

6. **Studio** (`src/scene.js`)
   ACES tone mapping, warm key/ fill/ rim lights, a hemisphere bounce, a canvas
   gradient backdrop, baked soft shadow planes, and orbit controls. Each backdrop
   style has light and dark palettes, selected by the document theme so the canvas
   matches the chrome. `frame()` fits the tree bounds into the band between the top bar
   and the Looks rail, matching width and height instead of a bounding sphere so tall
   conifers do not clip, and `capture()` renders PNGs at an explicit output size and
   aspect, then restores the live viewport.

State, preset definitions, parameter metadata, URL encoding, and the saved-preset
library (persisted in `localStorage`, validated on import) live in `src/state.js`; the
DOM controls and modals live in `src/ui.js`; `src/main.js` wires rebuild scheduling,
thumbnails, and exports together.

## Export notes

- **PNG** — rendered at the current camera angle into a fixed pixel size, independent
  of the window or pane size. Choose **Square** (1024², 2048², 4096²), **16:9**
  (1920×1080, 2560×1440, 3840×2160), or **Match view** (1024/2048/4096 wide at the
  current viewport aspect). The default is Square 2048×2048. The vertical field of
  view is preserved, so the tree keeps its framing and the horizontal crop adapts to
  the chosen aspect. **Center tree** frames the tree for the output aspect like the
  `F` key, captures, then restores the live camera. Transparent mode hides the
  backdrop, ground shadows, and the optional ground details.
- **GLB** — leaf instances are baked into one indexed mesh so the model opens correctly
  in Blender, Unity, and three.js. The file includes:
  - `TrunkAndBranches` (bark map + bump map; seamless palm detail map),
  - `Foliage` (leaf texture with alpha, vertex colors; palm fronds and leafy crown centre),
  - `Coconuts` (separate brown, vertex-colored palm coconut cluster; absent on other species),
  - `CanopyCore` (inner leaf texture; absent on palms).

  A 4–5k-leaf tree is roughly 12–14 MB because every leaf is real geometry; dense
  conifers carry ~10k sculpted blades and land nearer 30–35 MB. Palms export their
  shared trunk and merged low-poly crown, so they stay around 3.2 MB static (about
  4.3 MB with the wind clip). The
  scene background, camera, and shadow planes are intentionally excluded. When
  **Voxelize wood** is enabled, `TrunkAndBranches` contains the remeshed surface
  (plus any preserved deep twigs); the diagnostic voxel-grid cubes are never exported.

  The 3D panel also has a **Wind animation** switch, off by default. Turning it on
  skins all three meshes to a six-joint chain up the trunk and bakes a seamless 12 s
  loop driven by the current **Wind** strength, so the model sways in Blender, Unity,
  or three.js. Skinning costs about 24 bytes per vertex — roughly 8 MB extra on a
  dense tree — which is why it is opt-in. Per-leaf flutter stays studio-only; the
  exported loop moves the canopy as a whole. At `Wind = 0` the switch is disabled.

## Project structure

```
index.html
vite.config.js
vercel.json         immutable caching for versioned preset art
docs/
  canopytree-screenshot.png   studio screenshot used above
public/
  thumbs/v3/        pre-rendered preset rail images
src/
  main.js          app bootstrap, rebuild loop, dev hook
  state.js         defaults, species, presets, parameter metadata, URL state
  ui.js            panel, sliders, tabs, species chips, presets, modals, shortcuts
  scene.js         renderer, lighting, backdrop, camera, capture, framing
  ground.js        optional grass tufts and stones for scale
  export.js        GLB baking, wind rig, export
  styles.css       design system and responsive layout
  rng.js           hash + mulberry32 + seed tools
  noise.js         value noise / FBM
  tree/
    skeleton.js    species dispatch, trunk/limb/whorl/crown layout
    bark.js        bark geometry, texture, material, wood wind
    voxelize.js    optional voxel remesh + diagnostic voxel shell
    foliage.js     leaf/needle textures, anchors, colors, wind, core
    fronds.js      palm crown: merged low-poly fronds, coconuts, wind
    generate.js    tree assembly, stats, disposal
```

## Performance

- Default preset builds in roughly 60–160 ms and renders ~4,000–6,000 leaves; conifers
  sit around 10,000 sculpted blades (300–450 ms), while palms reuse the shared trunk
  and root-sleeve pass, so they also build in about 200–400 ms with far fewer leaves.
- Foliage uses `InstancedMesh` with `frustumCulled` disabled because the instance
  bounds are large. It is one draw call normally, and up to four when curl/fold
  coverage splits the crown into shape variants.
- The dev build exposes `window.__canopy` with `viewer`, `tree`, `params`, `state`,
  `rebuild()`, `frame()`, `render()`, and `look(position, target)` for inspection.
- Rebuilds are scheduled with `setTimeout` rather than `requestAnimationFrame`, so
  generation still completes when the tab is backgrounded.
- Preset rail images are pre-rendered files in `public/thumbs/v3/` (~14 KB each), so
  page load never builds extra trees or spins up a second WebGL context. `Save` still
  captures a thumbnail from the live canvas for custom looks.

## Credits

Built with [three.js](https://threejs.org/) and [Vite](https://vitejs.dev/). Source is on
[GitHub](https://github.com/SleakDev/CanopyTree). The look is inspired by the supplied
stylized reference tree.
