# AGENTS.md — Project Guidance

Guidance for AI coding agents and contributors working on **CanopyTree**, a procedural
stylized tree studio.

## Project at a glance

- Keep `docs/` local only. Use it for the roadmap, development log, tree comparisons
  and preset backups. Never stage, commit, push or link its contents from public files.
  Store the public README screenshot at `assets/canopytree-screenshot.png`.

- **What it is:** a browser-based, deterministic tree generator and product-style
  studio UI. A seed plus shape parameters produce a buttressed trunk, forked limbs,
  instanced foliage, and a lit studio backdrop. Users tune the tree, save/share looks,
  and export PNG or GLB.
- **Stack:** three.js (r187) + Vite 8, vanilla ES modules, plain CSS.
- **No framework, no TypeScript, no test runner, no linter.** There is no automated
  test suite. Verify changes by building and exercising the app in a browser.
- **Rendering:** WebGL2 is required. Target is ES2022.
- **Assets:** all bark, leaf, shadow, and backdrop textures are generated procedurally
  on canvases. There are no runtime image assets beyond the documentation reference
  photo.

## Commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies. |
| `npm run dev` | Vite dev server at `http://127.0.0.1:5173` (strict port). |
| `npm run build` | Production build into `dist/`. This is the main correctness gate. |
| `npm run preview` | Serve the production build. |
| `npm ci --prefix mcp` | Install optional local MCP dependencies after the root install. |
| `npm --prefix mcp test` | Exercise stdio tools and real exports with a local browser. |
| `node mcp/config.js` | Print a machine-specific stdio client entry. |
| `start.bat` | Windows launcher: installs deps if missing, starts Vite, opens the browser when it responds. |

Environment notes:

- Windows + PowerShell is the expected shell. If `npm` is blocked by execution policy,
  use `npm.cmd`.
- Node 20+.
- `vite.config.js` pins host `127.0.0.1`, port `5173`, `strictPort: true`. Do not rely
  on another port.
- `dist/` and `node_modules/` are generated. Never edit them by hand.
- This workspace is not currently a git repository. Do not assume git commands work.

## Architecture

Data flows in one direction:

```
index.html
  ├─ public/thumbs/          versioned preset rail images
  └─ src/main.js            app bootstrap, state owner, rebuild loop, export plumbing
       ├─ src/state.js      DEFAULTS, PARAM_META, presets, URL state, saved presets
       ├─ src/ui.js         panel DOM, controls, tabs, modals, shortcuts, mobile sheet
       ├─ src/scene.js      renderer, camera, lighting, backdrop, floor, capture
       ├─ src/ground.js     optional grass tufts and stones for scale
       ├─ src/export.js     GLB baking, wind rig (lazy-loaded)
       └─ src/tree/
            ├─ skeleton.js  species dispatch, trunk/limb/whorl/crown layout
            ├─ bark.js      bark geometry, fork/root sleeves, ground clip, texture, wind
            ├─ voxelize.js  optional voxel remesh + diagnostic voxel shell
            ├─ foliage.js   leaf/needle anchors, textures, colors, wind, core
            └─ generate.js  assembly, stats, bounds, disposal
```

Supporting modules:

- `mcp/tools.js` — shared MCP tool schemas and validation. `api/mcp.js` serves
  stateless `/mcp` recipes via Vercel and Vite. Keep browser launches and local
  files exclusive to `mcp/server.js` (stdio), stdout protocol-only and assets
  under ignored `exports/`. The website always requires a click to download.
  `#tree=` links use preset-relative changes; preserve the v1 share format.
- `src/rng.js` — string seed hashing, mulberry32, `Rng` with labeled forks.
- `src/noise.js` — value noise and FBM.
- `src/styles.css` — design tokens, light/dark themes, responsive layout.

## Core invariants

### 1. Generation must stay deterministic

The same seed + parameter object must always produce the same tree.

- Use the provided `Rng` streams, never `Math.random()` in generation code.
- Each subsystem gets an independent stream via `rng.fork(label)` so changing one
  feature does not reshuffle another.
- Noise must come from `createNoise(seed)` / the passed noise object.
- Any new stage that consumes randomness needs its own fork label and must consume it
  in a fixed order.
- Presets, share links, thumbnails, and reproducible bug reports all depend on this.

### 2. Parameters are plain data and the single source of truth

Every visible or structural tree property lives in `DEFAULTS` in `src/state.js` and has
an entry in `PARAM_META`. `main.js` owns the live `state.params` object.

To add or change a parameter, keep all of these consistent:

1. `DEFAULTS` (default value).
2. `PARAM_META` (label, range/step/decimals/unit/hint, or `type: 'toggle' | 'options'`).
3. The relevant `PARAM_GROUPS` entry.
4. Consumer code (`skeleton.js`, `bark.js`, `foliage.js`, `scene.js`, `main.js`).
5. Any preset overrides in `PRESET_OVERRIDES` if it should affect a built-in look.
6. `README.md` if the control is user-facing.

`normalizeParams` / `clampParam` already handle URL and preset validation, so ranges in
`PARAM_META` are the contract. Do not add out-of-band state for tree structure; it will
not survive share links or saved presets.

Scene-only parameters are listed in **two** places that must stay aligned:
`SCENE_ONLY_PARAMS` in `src/main.js` and `SCENE_ONLY` in `src/ui.js`. `voxelPreview` is
handled separately because it only toggles visibility. `groundProps` is scene-only but
its switch lives in the View visibility popover, not in `PARAM_GROUPS.scene`; it still
round-trips through presets and share links.

### 2a. Species are structural, and every one keeps the skeleton contract

`state.params.species` is a normal `options` parameter (`broadleaf`, `conifer`, `willow`, `palm`, `savanna`, `deadwood`, `flowering`,
`tropical`, `bamboo`, `baobab`, `bonsai`, `mangrove`, `fruit`, `cactus`, `fantasy`)
and is **not** scene-only: changing it rebuilds the tree. It travels
through presets, share links, and saved looks like any other value, and a missing value
normalizes to `broadleaf`.

`buildSkeleton` and `createFoliage` dispatch on it, but every species must return the
same skeleton shape so bark, voxel, wind, PNG, and GLB keep working unchanged:

```
{ trunk: { points, radii, fork, topRadius },
  branches: [{ points, radii, depth }],
  tips: [{ position, direction }],
  tiers: [{ t, radius, center }],   // conifer whorls; used for foliage rings
  crown: { center, clusters, halfW, halfH, crownBottom, crownTop, ... },
  forkSleeve: boolean, needles: boolean }
```

- `forkSleeve: false` skips the broadleaf crotch patch (conifers join the leader at
  many heights).
- Conifer foliage wraps tiers rather than following branches: `collectConiferAnchors`
  builds inner/middle/outer rings per `tiers` entry using the cone surface normal.
  Keep that ring layout when adding conifer parameters, or the silhouette turns into
  tufts on spokes again. The lowest whorl starts at 34% of the leader height, which is
  what keeps the trunk base and ground props visible. `gnarl` is the irregularity dial:
  it jitters whorl spacing, tier radius, ring lobes/tilt, anchor gaps, and branch
  length, so the cone never looks machine-stacked.
- Conifer leaves are real sculpted geometry (`createConiferBlade`), not alpha-cut
  cards: a V-folded strap with a lengthwise arc. Keep `position`, `normal`, `uv`, and
  `color` attributes on any new blade mesh so instancing, vertex tinting, the wind
  shader, and GLB baking keep working.
- The conifer core is a wide dark cone from 30% height to just under the apex. It
  exists to block sight lines through tier gaps; keep it wider than the inner ring
  (about 60% of the cone radius) or the canopy reads as see-through.
- Willow reuses the broadleaf trunk with a seeded S-bend and keeps `forkSleeve: true`.
  Its central umbrella and staggered ring of side umbrellas use `strandDrop` for
  curtain length. Lower domes sit on main boughs; higher side domes can branch off
  those boughs. Sample active bark splines for the secondary attachments so their
  bases stay inside the parent tubes.
  The carved willow relief fades to the shared bark profile at the root and fork
  sleeves so the knot and fluted grain do not open seams.
- Each willow anchor places one continuous, indexed blade from crest to tip.
  `createWillowStrandBlade` shapes the shoulder, lobe edges, and tip as one surface.
  Shorter blades cover the crest and inward-facing strands clear the fork. Batch
  blades by the proportion of length spent on the shoulder and by deformation
  coverage; keep `position`, `normal`, `uv`, and `color` for instancing, wind,
  vertex tinting, and GLB baking.
- Palm has an unbranched, ringed trunk and two staggered rings of continuous
  notched blades in `src/tree/palm.js`. Fronds and the optional coconut cluster use
  the same height-based wind as the trunk; fronds flex farther from the attachment.
  Both are authored meshes, so GLB export clones them directly.
- Savanna uses `src/tree/savanna.js` to grow leaders and secondary forks to the
  centers of flat foliage pads. Keep tip rosettes off, fit the near rim in studio
  and centered PNG views, and anchor thumbnail shadows to the trunk base.
- Deadwood grows broken limbs in `src/tree/deadwood.js`. Its crown has no clusters
  or core. Only intact twig tips carry optional buds, which follow the wood wind.
  Bare trees return an empty foliage group and no leaf material. Skip foliage
  when snapshotting materials and exporting GLBs for those trees.
- Flowering raises the forked crown and adds instanced blossoms and stems at leaf
  rosettes in `src/tree/flowers.js`. Bake both into `Blossoms` in GLBs. Loose
  petals use the studio clock and are included only in the studio and PNGs.
- `season`, `seasonProgress` and `snowCover` live in Scene but rebuild the tree.
  `src/tree/seasons.js` derives foliage settings after wood generation. Original
  and zero progress bypass the effects. Keep thinning independent of mesh quality,
  exclude painted cores from bare trees, and preserve the wood bend field on
  snow. Winter retains the authored leaf count. Sample the highest blades from
  above and blend deposits into a separate rounded canopy mesh. Palm snow
  follows the authored frond surfaces. `CanopySnow` follows foliage
  visibility and wind; `Snow` follows bark visibility and wind. Keep the two
  layers separate in GLB exports and omit both when snow cover is zero.
- `clusters: []` is also valid when conifer anchors come from tiers instead of
  crown lobes; the foliage builder then supplies its own core.
- Keep each species on its own `rng.fork(...)` label and consume randomness in a fixed
  order, or determinism breaks per species.
- Add the species id to `SPECIES` in `state.js`; the chips, rail filtering, and
  `presetsForSpecies` all read from it.

### 3. Rebuilds are async, debounced, token-guarded, and disposable

`generateTree()` is `async` because the voxel pass is dynamically imported.

- Rebuilds are scheduled with `setTimeout`, **not** `requestAnimationFrame`, so
  generation completes in background/hidden tabs.
- Every schedule increments `buildToken`. When an older build finishes late, its tree
  is disposed and discarded.
- Coalesce live slider input into a zero-delay timer. Reuse unchanged wood for
  canopy edits. Structural edits show a lightweight draft, then `woodBuilder.js`
  runs `wood.worker.js` on release. Saves and exports wait for full detail.
- Transfer retained maps and core geometry before disposing the previous tree.
- Expensive voxel sliders (`voxelDepth`, `voxelResolution`, `voxelMeshDetail`) do not
  rebuild during `live`; they rebuild on release.
- Always dispose the previous tree (`disposeTree`) when replacing it. Geometry,
  materials, and every map (`map`, `bumpMap`, `normalMap`, etc.) must be released.
  Preview modes can detach maps from live materials, which is why `viewOriginals` is
  also scanned during disposal.
- Stale async results must be disposed, not added to the scene.
- Scene-only changes (`wind`, sun angles/intensity, `backdrop`, `groundProps`)
  avoid a full rebuild where possible. `groundProps` rebuilds only the
  decoration group, never the tree, and defaults to **on**; the Scene toggle restores
  the plain stage.
- Scene → Mesh quality (`quality`, 0–100, step 5) keeps the preset selected but
  rebuilds tree geometry. Preserve the High leaf count, anchors, seed streams and
  ground composition at every setting. With voxels on, rebuild on release and
  simplify the welded wood instead of changing the source shell.

### 4. Preview modes never affect exports or data

`Hide leaves`, `Hide branches`, `Gray`, `Wireframe`, and `Show voxel grid` are inspection
aids only.

- They live in the `view` object (`canopytree-view-v1`), separate from `state.params`.
- They are excluded from share URLs and saved presets.
- Exports run through `withNaturalPreview()` so the authored materials, full foliage,
  and remeshed bark are used, never the diagnostic preview.
- `Show voxel grid` swaps the bark mesh for the raw voxel shell; exports and preset
  thumbnails must always prefer the remeshed bark.
- When changing view logic, preserve the material snapshot/restore path. Gray and
  wireframe modes temporarily strip maps and vertex colors.

### 5. Ground, root, and floor alignment

These constants are coupled by design:

- Bark is physically clipped at `y = 0.003` (`clipGeometryToGround`).
- The studio floor sits at `y = 0.002`.
- Contact shadows sit at `y = 0.006` / `0.008`.
- Optional ground props (grass, stones) sit on the floor with blob shadows at `y = 0.005`.

If you change one, check the others. The intent is roots that look planted and cut off
at the ground with no floating gap or visible buried geometry. The floor is a
soft-edged disc that fades into the backdrop; transparent exports hide it, the contact
shadows, and the ground props.

Size the root sleeve grid around the full tapered root chains, with padding
for the smooth union, bark relief, and MarchingCubes border. Open root tips
let the voxel flood fill into the roots and leave fragments.

### 6. Voxel pipeline

`src/tree/voxelize.js` is optional and wood-only. It is dynamically imported from
`bark.js` so the chunk stays out of the initial load.

Pipeline order matters:

1. Rasterize triangles into a conservative surface shell, with a border of air
   even at the lowest voxel resolution.
2. Flood-fill air from the grid border; unreachable cells are solid.
3. Exact EDT (separable 1D squared distance transform) for a smooth signed field.
4. A `three-mesh-bvh` pass refines distance near the skin.
5. Blur the field only in a narrow band to round marching-cubes facets without
   changing topology.
6. Marching cubes.
7. **Weld vertices with `mergeVertices` before `SimplifyModifier`.** Unwelded MC
   output makes decimation explode or do nothing. This was a real bug; keep the weld.
8. Decimate to `voxelMeshDetail` (`0.05–1.0`, default `1.0`).

Constraints and expectations:

- `voxelResolution` is `48–256`, step 8, default `192`; `MAX_CELLS = 256`.
- `voxelDepth` selects how many branch levels are voxelized. Deeper levels remain
  authored tubes and are deliberately excluded from the diagnostic voxel preview.
- Voxelization must never include leaves or the canopy core.
- Remeshed bark uses continuous cylindrical UVs and procedural crevice colors to avoid
  visible UV patches from buried geometry.
- The voxel shell is a diagnostic cube mesh; it is never exported.
- Higher resolutions are expensive (seconds). Keep the loading wheel and async chunk.
- The loading label switches between `Voxelizing wood…` and `Growing leaves…`.

### 7. Export behavior

PNG export is rendered at fixed pixel sizes, independent of the window or pane size.
`viewer.capture({ width, height, transparent })`:

- Sets the renderer to the exact output size and pixel ratio 1.
- Sets camera aspect to `width / height`, preserving vertical FOV.
- Renders, reads the data URL, then restores the live renderer size, pixel ratio, and
  camera aspect.
- Falls back to the legacy `scale` path for internal thumbnails.
- `Center tree` (`exportCurrent` → `captureCenteredPng`) matches the camera aspect to
  the output size, calls `viewer.frame(bounds)` for an F-key fit, captures, then
  restores the saved camera position, target, near/far, aspect, and view box. The live
  orbit must never be left changed after an export.
- Live framing passes a `bottomInset` measured from the Looks rail and a `topInset`
  measured from the top bar, so the ground line clears the rail and the crown clears
  the chrome. `frame()` fits the box's width and height into that free band rather than
  a bounding sphere; a sphere clips tall conifers. Exports call `frame(bounds)` with no
  insets because they have no UI to avoid.

PNG choices exposed by the UI:

| Shape | Sizes |
| --- | --- |
| Square | 1024×1024, 2048×2048, 4096×4096 |
| 16:9 | 1920×1080, 2560×1440, 3840×2160 |
| Match view | 1024 / 2048 / 4096 wide at the live viewport aspect |

Default is **Square 2048×2048**. The PNG **Framing** choice is **Current view**
(default) or **Center tree** (F-key fit, restored afterward). Transparent mode hides
the backdrop, floor, contact shadows, and ground props. Exports always use natural
materials and the remeshed bark. `viewer.capture` zeroes `uTime`, `uWind`, and `uGust`
for the duration of the render, then restores them, so PNGs and preset thumbnails are
reproducible rest-pose images.

GLB export (`src/export.js`, lazy-loaded) bakes leaf instances into one indexed mesh
and includes `TrunkAndBranches`, `Foliage`, and `CanopyCore`. It intentionally excludes
the backdrop, camera, shadow planes, ground props, and diagnostic voxel cubes. When
voxelization is on, `TrunkAndBranches` contains the remeshed surface plus any preserved
deep twigs.

The GLB panel has an opt-in **Wind animation** switch (off by default). When on and
`wind > 0`, the exporter builds a six-bone chain up the trunk, adds `skinIndex` /
`skinWeight` to the tree meshes (cloned, never the live geometry), and writes a
seamless 12 s `Wind` clip with `GLTFExporter`'s `animations` option. Only bones above
the root rotate, so the base stays planted; the amplitude tracks tree height so the
export matches the studio reading. Skinning adds ~24 bytes per vertex (about 8 MB on a
dense tree), which is why it stays opt-in. Per-leaf flutter is studio-only.

When changing export sizes, update `src/ui.js` and the export sections of `README.md`;
do not reintroduce viewport-dependent output.

### 8. Responsive UI

- Desktop panel is a fixed side panel. Collapsing it reveals the floating **Tune**
  button. The state is persisted in `canopytree-panel-collapsed`.
- Tablets keep that fixed side panel; only phones and short landscape viewports
  (`max-width: 599px` or height under 600px) use the bottom sheet. The breakpoint must
  stay in sync with `sidePanelQuery` in `src/ui.js`.
- The sheet uses `z-index: 31`, above the `.mobile-scrim` at `30`, so it cannot be
  dimmed or blocked by its own scrim.
- `body.panel-open` controls sheet visibility; tapping the scrim or the close button
  dismisses it.
- Verify mobile changes at a narrow viewport (about 420 px), including tab clicks,
  close, scrim tap, and focus behavior.
- The species chip row sits at the top of the Looks rail with **Save** and the collapse
  chevron pinned to its right; the row scrolls horizontally and filters built-in cards
  only. Saved looks stay visible after the built-ins. **Import** lives in the top bar
  beside Export. Collapsing hides only the preset rail; the chip row stays usable.
- The View toolbar stacks Show, Shading, Fit tree and Spin vertically, switching to
  a row on short screens. It slides left behind a labeled View button. Keep Fit tree
  and Spin on the same handlers as F and T.
- Pressing **H** hides the top bar, the customize panel, the Looks rail, and the view
  controls behind an opacity rule. Do not reintroduce entrance animations with
  `fill-mode: both` on those elements: the fill would pin opacity at 1 and break H.
- Pressing **N** expands or collapses the customize panel; on phones it opens or closes
  the bottom sheet, and from the H-hidden state it reveals the UI with the panel open.
- Pressing **M** expands or collapses the bottom Looks rail. From the H-hidden state it
  reveals the UI with the rail expanded.
- The side panel's bottom edge is driven by `--looks-height`, published from
  `main.js` and kept fresh by a `ResizeObserver` on `#looks`. The Looks rail grows
  when species chips appear or new categories are added; never hard-code a panel
  bottom that assumes the rail's old height.
- Preserve touch targets and safe-area insets (`env(safe-area-inset-bottom)`).
- The theme, seed, and export controls stay in the top bar on phones; Share and Help
  are the first actions to collapse. Never hide the theme toggle, or dark mode becomes
  unreachable on small screens.
- Top bar below 1120 px: the seed control flexes (max 340 px) and its “SEED” label
  drops, so the action row never overlaps it. The brand tag drops at 860 px. Keep
  `.top-actions > *` non-shrinking; the seed column is what gives way.
- The loading overlay is centered in the viewport and covers long rebuilds. While the
  mobile sheet is open it is hidden, so it cannot ghost through the translucent panel;
  the panel footer carries the busy state instead.

### 9. Persistence

Browser-local keys and their owners:

| Key | Contents |
| --- | --- |
| `canopytree-view-v1` | Preview modes: hide leaves/branches, shading. |
| `canopytree-view-collapsed` | Left View toolbar collapsed state. |
| `canopytree-theme` | Light/dark interface theme. |
| `canopytree-panel-collapsed` | Desktop panel collapsed / mobile sheet state. |
| `canopytree-looks-collapsed` | Preset rail collapsed state. |
| `canopytree-custom-presets-v1` | Saved custom presets with thumbnails. |

Share links use the URL hash (`encodeState` / `decodeState`, version `v: 1`) and only
encode non-default parameters plus the seed. The app does **not** mirror state into
the address bar while the user tunes; `buildShareUrl` is called only from the Share
action, and an applied hash is stripped with `history.replaceState` so the URL stays
clean. Treat that schema as a compatibility surface; bump the version if the payload
format changes.

### 10. Rendering and performance

- Foliage is one or more `InstancedMesh` objects under a `Group`, with frustum culling
  disabled because instance bounds are large. Curl/fold coverage can split it into up
  to four shape variants (one draw call each).
- Leaf coverage decisions use a separate integer hash seeded from the tree seed, never
  the generation `Rng` stream, so changing a coverage slider cannot reshuffle the
  foliage layout.
- Default builds target roughly 60–160 ms and ~4,000–6,000 leaves. Avoid work that
  scales badly per leaf (per-instance geometry, per-frame allocations).
- Reuse scratch vectors/objects in hot loops where practical.
- Dispose everything on rebuild. Leaks are easy to introduce with generated textures.
  The ground props group owns its geometry, materials, and blob texture; `dispose()`
  must keep releasing them on every toggle and tree rebuild.
- Wood wind is a shader-only displacement driven by a per-vertex `bend` attribute
  added to the final bark geometry after merging, clipping, and the voxel remesh. The
  field is continuous in object space (`pow` of normalized height), so tubes, the fork
  sleeve, and remeshed surfaces sway together without cracks. Keep the roots at 0 and
  the amplitude below the leaf sway; the wood should read heavy, not rubbery.
- The bark, leaf, and grass shaders each own a uniform set and are composed through
  `syncWindUniforms()` in `main.js`. A new wind consumer must add its uniforms to
  `tree.windUniforms` (or the ground-prop equivalent), not tick time itself.
- Ground props are intentionally tiny (~6k grass vertices at high quality across three
  islands, plus faceted stones) and sway through their own wind uniforms, composed with
  the tree's in `main.js`. Do not turn them into instanced foliage or add per-leaf work.
- Voxel builds are the slow path; do not make them run on every slider tick.

## Code conventions

- ES modules, single quotes, semicolons, 2-space indentation, trailing commas in
  multiline literals.
- `camelCase` for values/functions, `PascalCase` for classes and three.js-style types.
- Prefer small pure helpers near the top of a module; export the public factory/entry
  point.
- Comments should explain **why** (constraints, edge cases, non-obvious math), not
  restate the code. Existing JSDoc blocks document tricky pipeline stages; keep that
  style.
- Three.js objects are created locally and returned in a small result object
  (for example `{ mesh, geometry, material, uniforms }`), not attached to globals.
- UI changes: follow the existing event-delegation and `data-*` attribute patterns in
  `ui.js`. Keep controls generated from `PARAM_META`; do not hard-code a parallel list.
- CSS: use the custom properties in `:root` / `[data-theme="dark"]`. Do not hard-code
  palette colors that already have tokens. Add responsive rules in the existing
  `max-width: 1120px` block.
- Accessibility: keep labels, `aria-*` attributes, roles, focus handling, and keyboard
  shortcuts working. Do not remove focus styles.
- Keep `README.md` in sync for user-facing features, controls, architecture, and
  exports.

## Common tasks

### Add a tree parameter

1. Add the default to `DEFAULTS`.
2. Add metadata to `PARAM_META` (and a group in `PARAM_GROUPS`).
3. Consume it in the tree stage (usually `skeleton.js`, `bark.js`, or `foliage.js`).
4. Decide whether it is scene-only; if so update both `SCENE_ONLY` sets.
5. Ensure it clamps and round-trips through URL/preset normalization.
6. Add README/docs text if user-facing.

### Add a preset

1. Add an entry to `PRESET_OVERRIDES` with `species`, `name`, `blurb`, `seed`, `tone`,
   and `values` (only overrides of `DEFAULTS`).
2. Keep the order in mind; chips filter the rail by species, and `1`–`9` map to
   positions **within the active species**; `0` selects the tenth when available
    (107 built-ins across 15 families). `src/studies.js` adds 14 family presets
    and maps legacy `illustrated` settings to independent modifiers. Keep the
    generators driven by those individual parameters.
3. Add its image path to `PRESET_THUMBNAILS` in `src/state.js`, then render the art with
   `__canopy.thumbnailData()` and save the result under `public/thumbs/<version>/`.
   Built-ins never generate thumbnails at runtime; only imported looks without art
   fall back to the lazy renderer.
4. Bump `PRESET_THUMBNAIL_DIR` (`v3` → `v4`) whenever a preset's values, the foliage
   look, or the thumbnail framing change, so caches fetch fresh images.

### Change export sizes

1. Update the size tables in `openExport()` in `src/ui.js`.
2. Keep `outputSize()` as the single place that computes dimensions.
3. Pass explicit `width` / `height` through `main.js` to `viewer.capture`.
4. Verify the actual PNG dimensions, not just the modal summary.
5. Update `README.md`.

### Work on the voxel pass

1. Keep it wood-only and lazily imported.
2. Preserve the surface-shell → flood-fill → EDT → BVH refine → band blur → MC order.
3. Keep `mergeVertices` before `SimplifyModifier`.
4. Cap memory and polygon counts (`N <= 256`, `MAX_POLYGONS`).
5. Confirm both the diagnostic shell and the remeshed bark, at several mesh-detail
   values (for example `1.0`, `0.6`, `0.3`, `0.05`).
6. Confirm disposal and token cancellation when parameters change mid-build.

### Touch mobile layout

1. Change the `@media (max-width: 1120px)` rules in `styles.css`.
2. Keep the sheet above the scrim (`31` vs `30`).
3. Verify at ~420 px: open, tab switch, slider drag, close, scrim tap.
4. Check both light and dark themes.

## Manual verification checklist

Run before finishing any non-trivial change:

1. `npm.cmd run build` succeeds.
2. `npm.cmd run dev` (or `start.bat`) serves `http://127.0.0.1:5173`.
3. No console errors during load, rebuild, theme switch, or export.
4. A normal rebuild completes and the tree replaces the previous one cleanly.
5. Toggle every preview mode and confirm exports still look natural.
6. PNG export at one Square and one 16:9 size; decode/inspect the actual pixel size.
7. Transparent PNG hides the backdrop, floor, and shadows.
8. **Match view** keeps the live composition and restores the canvas afterward.
9. Voxelize on: loading wheel appears, remesh completes, preview shell is diagnostic
   only, deeper twigs remain tubes, and exports contain no voxel cubes.
10. Share URL reproduces the same seed and parameters; reset and presets work.
11. Mobile bottom sheet opens above the scrim and is fully interactive.
12. GLB export opens with bark and foliage and no studio geometry.
13. **Species chips** switch families, filter the rail, and survive a share link,
    preset, and saved look. Number keys stay inside the active family.
14. A conifer builds with no fork sleeve, keeps its whorls on the leader, voxelizes,
    sways, and exports static + animated without errors.
15. A willow builds a bowed trunk with arcing limbs, distinct hanging umbrellas, an open
    fork, and chained pointed blades; it voxelizes, sways, and exports static + animated.
16. **Wind animation** off produces a static GLB with no skin or animation; on produces
    one 12 s `Wind` clip and skinned meshes, and it loads back through `GLTFLoader`.
    The base must stay planted and the crown must actually move.
17. At `Wind = 1`, orbit the tree: the trunk and limbs sway subtly with the canopy, no
    cracks at the fork, and no visible gap between twigs and leaves.
18. Light/dark themes both read correctly, including canvas backdrop.

## Dev hooks

In dev builds only, `window.__canopy` exposes:

- `viewer` — scene, renderer, camera, controls, capture.
- `tree` — current generated tree (bark, foliage, bounds, stats).
- `params` / `state` — live parameter and preset state.
- `ui` — UI controller.
- `rebuild()` — regenerate the current params.
- `export(format, options)` — run the export path directly.
- `render()` — draw one frame.
- `frame()` — reframe the camera.
- `look(position, target)` — set camera and target.
- `thumbnailData(ids?)` — render preset rail art at 360×393 and return `{ id: dataUrl }`.

Example checks:

```js
__canopy.rebuild();
__canopy.export('png', { width: 2048, height: 2048, transparent: false });
__canopy.tree.stats; // { leaves, rosettes, branches, vertices, triangles, ms }
```

## Do not

- Do not edit `dist/`, `node_modules/`, or `package-lock.json` by hand.
- Do not introduce `Math.random()` into generation or use unseeded noise.
- Do not add tree state outside `state.params`; species is structural state, not a UI
  mode, and must round-trip through presets, share links, and saved looks.
- Do not let a species skip the skeleton contract; bark, voxel, wind, and the GLB rig
  all read trunk/branches/tips/crown.
- Do not make PNG output depend on viewport size.
- Do not let preview modes (hide, gray, wireframe, voxel grid) leak into exports.
- Do not remove the marching-cubes weld before decimation.
- Do not change ground/root/floor constants independently.
- Do not rebuild on every live tick of the expensive voxel sliders.
- Do not generate preset thumbnails during boot or on the first-paint path; built-in
   art ships in `public/thumbs/` and only missing art uses the lazy fallback.
- Do not add runtime dependencies casually; the project is intentionally small.
- Do not skin, clone-edit, or otherwise mutate the live bark/foliage geometry while
  exporting; add skin data to export-only clones and dispose them.
- Do not bake the wind rig unless the export dialog's switch is on; the default GLB
  stays static and lean.
- Do not leave stale geometry, materials, or textures undisposed after a rebuild.
- Do not remove accessibility labels, focus states, or keyboard shortcuts.
