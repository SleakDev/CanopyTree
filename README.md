# CanopyTree

Design stylized 3D trees in your browser. Start with one of **47 presets**, shape the trunk and canopy, then export a **PNG** or a **GLB** with optional wind animation.

**[Open the studio](https://canopytree.sleakgames.com)** · [Tree families](#tree-families) · [Export](#export) · [Shortcuts](#shortcuts) · [Run locally](#run-locally)

[![Reference Oak in CanopyTree, with the View toolbar on the left, trunk controls on the right and Broadleaf presets below](assets/canopytree-screenshot.png)](https://canopytree.sleakgames.com)

## Tree families

Choose a family above the **Looks** rail to browse its presets. Each family grows its own trunk, branches and foliage from a seed. The same seed and settings reproduce the same tree.

| Broadleaf · 8 | Conifer · 5 | Willow · 6 |
| :---: | :---: | :---: |
| ![Reference Oak with a broad, rounded crown](public/thumbs/v10/reference.webp) | ![Silver Spruce with tiered branches](public/thumbs/v3/silver-spruce.webp) | ![Weeping Willow with hanging foliage](public/thumbs/v6/weeping-willow.webp) |
| **Reference Oak** | **Silver Spruce** | **Weeping Willow** |
| Forked limbs and rounded leaf clusters | Tiers of folded needles around a central trunk | A bowed trunk and curtains of pointed leaves |

| Palm · 5 | Savanna · 7 | Deadwood · 10 |
| :---: | :---: | :---: |
| ![Coconut Palm with arching fronds](public/thumbs/v8/coconut-palm.webp) | ![Umbrella Acacia with an open fork and flat canopy](public/thumbs/v11/umbrella-acacia.webp) | ![Haunted Oak with a hollow trunk and exposed roots](public/thumbs/v12/haunted-oak.webp) |
| **Coconut Palm** | **Umbrella Acacia** | **Haunted Oak** |
| A ringed trunk, notched fronds and optional coconuts | Angled boughs under flat foliage pads | Crooked branches, splintered tips and mossy roots |

| Flowering · 6 | | |
| :---: | :---: | :---: |
| ![Japanese Sakura](public/thumbs/v13/japanese-sakura.webp) | ![Golden Shower](public/thumbs/v13/golden-shower.webp) | ![Royal Poinciana](public/thumbs/v13/royal-poinciana.webp) |
| **Japanese Sakura** | **Golden Shower** | **Royal Poinciana** |
| Pink blossoms and drifting petals | Long yellow sprays beneath the crown | Scarlet flowers across a wide canopy |

<details>
<summary>All 47 presets</summary>

- **Broadleaf:** Reference Oak, Silver Maple, Lush Broadleaf, Young Sapling, Windblown, Bonsai, Autumn, Cherry Blossom
- **Conifer:** Silver Spruce, Blue Fir, Alpine Fir, Golden Spruce, Cedar Spire
- **Willow:** Weeping Willow, Golden Willow, Willow Sapling, Riverbank Willow, Old Grove Willow, Copper Willow
- **Palm:** Coconut Palm, Trade Wind Palm, Silver Palm, Golden Palm, Emerald Giant
- **Savanna:** Umbrella Acacia, African Thorn, Golden Savanna, Windswept Acacia, Ancient Flat Top, Copper Veld, Highveld Acacia
- **Deadwood:** Haunted Oak, Lightning Struck, Ancient Snag, Desert Skeleton, Fallen Elder, Winter Birch, Bog Stump, Ivory Fork, Gale Scar, Last Ember
- **Flowering:** Japanese Sakura, Pink Magnolia, Purple Jacaranda, Golden Shower, White Dogwood, Royal Poinciana

</details>

## Make your first tree

1. **Pick a silhouette.** Select **Broadleaf → Windblown**. Drag to orbit, right-drag to pan and scroll to zoom. Press `F` to fit the tree.
2. **Shape the crown.** Open **Customize → Crown** and raise **Crown height** to round out the flat canopy. Lock **Crown width**, then choose **Randomize** to explore variations that keep its span.
3. **Refine the leaves.** Increase **Leaf alignment** for a smoother outline or reduce it to let each cluster fan out. **Leaf gravity** pulls the tips down. Coverage sliders set the fraction of leaves that receive each effect.
4. **Check it in motion.** Adjust **Scene → Wind**, then press `T` to spin the tree. Use **View → Shading → Gray** to judge the shape without color.
5. **Keep the result.** Choose **Save** to name the look in this browser, **Share** to copy a reproducible link, or **Export** to download an image or model.

### Explore variations

Try **Savanna → Umbrella Acacia**. Increase **Crown → Scallop** to stagger the pads or lower it for a flatter skyline. Push **Asymmetry** toward either end to tilt the canopy, then adjust **Trunk → Lean** to follow the same direction.

For flowers, try **Flowering → Golden Shower**. In **Crown**, lower **Hanging sprays** to gather blooms closer to the leaves. Adjust **Blossom density**, **Blossom radius**, **Petals per flower** and **Petal cup** to shape the clusters. Under **Leaves**, set petal hue, saturation and lightness independently of the foliage.

**Falling petals** drift in the studio and appear in a repeatable pose in PNGs. Set the slider to zero for a clean cutout. GLBs include the attached blossoms and stems in a separate `Blossoms` mesh with optional wind animation. Loose petals stay out of the model.

For a weathered tree, start with **Deadwood → Haunted Oak**:

- **Trunk:** deepen the **Trunk hollow**, add **Moss** around the roots, or raise **Sun bleaching** for pale bark. **Fall angle** lowers the main stem toward the ground.
- **Limbs:** increase **Breakage** to shorten branches and expose splintered ends. **Crown** controls the width, height and asymmetry of the remaining branches.
- **Leaves:** raise **Leaf buds** to grow small clusters on intact twig tips. At zero, the tree is bare.

### Change the season

Choose **Scene → Season**. **Season progress** blends from the authored tree at 0% to the selected season at 100%. The seed, trunk and branches stay fixed. Select **Original** to restore your leaf colors and flowers. Saved looks and share links include the season settings.

| Season | What changes |
| --- | --- |
| Spring | Smaller, brighter leaves and more blossoms on Flowering trees |
| Summer | Fuller green foliage and fewer blossoms |
| Autumn | Reds and oranges on deciduous trees, with partial leaf loss |
| Winter | Leaves stay in place beneath rounded snow caps. Increase **Snow cover** to grow and join patches across the crown, conifer tiers and willow crests. Snow also follows palm fronds and upward-facing wood. Bare Deadwood stays bare. |
| Dry | Thinner, ochre crowns, especially on Savanna trees. Older palm fronds turn brown. |

At 100%, the seasonal palette takes over the leaf hue and saturation. Reduce progress to mix in your own colors. **Snow cover** at zero gives a snow-free winter.

| To change… | Use |
| --- | --- |
| One value | Click the die beside it. |
| Several values with the same seed | Choose **Randomize** in Trunk, Limbs, Crown or Leaves. It leaves Scene and Voxel settings alone. |
| The seed while keeping your settings | Press `S`. Use `Alt` + `←` or `→` to revisit seeds. |
| The whole look within a family | Choose **Surprise me**. |

Padlocks protect values from randomization and **Surprise me**. You can still edit locked values manually, reset the tree or load another preset. **Unlock all** clears locks for the visible controls in the current tab. Locks expire on reload.

### Save and share

- **Save** adds a card after the built-in presets. Download the card as JSON for a backup or use **Import** on another device. Import accepts a single preset, a list or a preset library.
- **Share** copies a link containing the seed and settings. Use the Share button each time you want a new link: the address bar stays clean while you edit.
- **View → Show** controls leaves, branches and ground details. Ground details are saved with the look. Leaf and branch visibility, Gray, Wireframe and the voxel grid are inspection tools only. They never change a saved look, share link or export.

## Export

Press `E` to open **Export**. Both formats use the complete tree with its natural materials, even when parts are hidden in the preview.

### PNG image

| Shape | Available sizes |
| --- | --- |
| Square | 1024 × 1024 · **2048 × 2048 (default)** · 4096 × 4096 |
| 16:9 | 1920 × 1080 · 2560 × 1440 · 3840 × 2160 |
| Match view | 1024, 2048 or 4096 pixels wide at the viewport’s aspect ratio |

**Current view** keeps your camera angle and vertical framing. A narrower output can crop wide branches. Choose **Center tree** to fit the entire tree to the output size and restore your camera afterward.

For a cutout, enable **Transparent background** to remove the backdrop, floor, shadows, grass and stones. PNG captures freeze wind at rest.

### GLB model

The binary glTF file contains textured wood and foliage, with leaf instances baked into mesh geometry. It includes the canopy core where applicable and a separate coconut mesh when enabled. The studio camera, backdrop, ground props and shadow planes stay out of the file.

GLB exports are **static by default**. Set **Scene → Wind** above zero and enable **Wind animation** in Export for a seamless 12-second loop. A six-joint rig sways the trunk and crown while keeping the base planted. Individual leaf flutter stays in the studio.

PNG and GLB capture the selected season. GLBs bake leaf loss and seasonal colors into the model. Snow on foliage and wood exports as separate `CanopySnow` and `Snow` meshes. Both follow the wind rig when enabled.

### Reduce the triangle count

Start with **Scene → Mesh quality**. Lower it from 100% in 5% steps to simplify foliage and wood while keeping leaf count and placement. Watch the triangle count in the panel footer: the slider sets detail, so 50% quality does not guarantee half the triangles. Use **Leaf density** if you also want fewer leaves.

Drag a slider to preview edits. Leaf and season controls reuse the wood. Structural edits show a lighter mesh while you drag, then refine it in the background at your selected quality. Saving and exporting wait for the finished model.

For smoother branch junctions, enable **Voxel → Voxelize wood**. This rebuilds the trunk and selected branches as a continuous surface. Voxel settings and voxelized mesh quality update on release. Higher resolutions can take several seconds.

| Control | What it changes |
| --- | --- |
| Voxelize depth | How many branch levels join the trunk in the remesh. Deeper twigs keep their original tubes. |
| Voxel resolution | Grid detail, from 48 to 256. Higher values preserve finer features. |
| Mesh resolution | How much of the resulting surface to keep, from 0.05 to 1.0. |
| Show voxel grid | Previews the raw shell. Exports always use the finished wood. |

## Shortcuts

| Keys | Action |
| --- | --- |
| `1`–`9`, `0` | Choose a preset within the active family. `0` selects the tenth when available. |
| `R` / `S` | Regenerate the current seed / try a new seed |
| `Alt` + `←` / `Alt` + `→` | Previous / next seed |
| `F` / `T` | Fit tree / toggle spin |
| `L` / `B` | Toggle leaves / branches |
| `G` / `W` | Toggle gray shading / wireframe |
| `N` / `M` | Toggle Customize / Looks |
| `H` | Hide or show the interface |
| `E` | Open Export |
| `?` / `Esc` | Open the guide / dismiss a dialog or mobile panel |

## Run locally

Use a **WebGL2** browser and npm with **Node.js 22.12+** or **Node.js 20.x** starting at 20.19.

```bash
git clone https://github.com/SleakDev/CanopyTree.git
cd CanopyTree
npm ci
npm run dev
```

Open **[127.0.0.1:5173](http://127.0.0.1:5173)**. The dev server requires that port to be free. On Windows, you can also double-click `start.bat` after cloning to install missing dependencies and open the studio.

Run `npm run build` to generate `dist/`, then `npm run preview` to serve the production build locally.

## Automate with MCP

The [CanopyTree MCP server](mcp/README.md) supports two ways to generate up to ten seeded variants per call:

- **Website (Streamable HTTP):** connect to `https://canopytree.sleakgames.com/mcp` on deployments with the MCP function enabled. Get compact links to editable trees. Request PNG, GLB or JSON to show download buttons in the studio.
- **Local (stdio):** render PNGs, export static or animated GLBs, and create importable preset libraries unattended. Results contain file paths and short statistics.

For local setup, after `npm ci` in the project root, run:

```bash
npm ci --prefix mcp
node mcp/config.js
```

Copy the printed server entry into your client's MCP configuration. For example, ask: **“Use CanopyTree to make three snowy blue firs with 60% snow cover. Save transparent PNGs, animated GLBs and a preset library.”**

<details>
<summary><strong>How the generator works</strong></summary>

CanopyTree uses [three.js](https://threejs.org/), [Vite](https://vite.dev/) and vanilla JavaScript modules. Bark, leaf, shadow and backdrop textures are generated on canvases. Built-in preset thumbnails ship separately in `public/thumbs/` so the studio only grows the active tree on startup.

| Stage | Implementation |
| --- | --- |
| Settings | [state.js](src/state.js) defines parameters, presets, validation and share links. [ui.js](src/ui.js) builds controls from that metadata. |
| Seed | [rng.js](src/rng.js) supplies independent random streams for each generation stage. [noise.js](src/noise.js) adds repeatable variation. |
| Structure | [skeleton.js](src/tree/skeleton.js) lays out each family. [savanna.js](src/tree/savanna.js) places umbrella pads and supporting forks. [deadwood.js](src/tree/deadwood.js) grows broken limbs and weathers the wood. |
| Wood | [bark.js](src/tree/bark.js) builds the trunk, roots and joints. The optional [voxel pass](src/tree/voxelize.js) fills the wood volume, extracts a surface with marching cubes and welds vertices before simplification. |
| Foliage | [foliage.js](src/tree/foliage.js) places instanced leaves, needles and willow strands. [palm.js](src/tree/palm.js) builds faceted fronds and coconuts. [flowers.js](src/tree/flowers.js) adds flower clusters and drifting petals. |
| Seasons | [seasons.js](src/tree/seasons.js) derives species-specific colors, thins foliage and builds snow on upward-facing wood. |
| Assembly | [generate.js](src/tree/generate.js) groups meshes, measures bounds and counts triangles. [main.js](src/main.js) schedules rebuilds and discards stale results. |
| Rendering | [scene.js](src/scene.js) manages lighting, framing and PNG capture. [ground.js](src/ground.js) adds grass and stones. [export.js](src/export.js) bakes GLB geometry and the optional wind rig. |

In development, inspect the current tree from the browser console:

```js
__canopy.tree.stats  // Leaf, branch, vertex and triangle counts, plus build time
__canopy.params      // Current seed and settings
__canopy.frame()     // Fit the tree in the viewport
```

</details>
