# CanopyTree MCP

Both transports expose `canopy_catalog` and `canopy_generate`. Pick the website for editable links or the local process for unattended file exports.

## Connect to the website

On a deployment with the MCP function enabled, add **Streamable HTTP** with URL `https://canopytree.sleakgames.com/mcp`. No local checkout, browser automation or API key is required. For clients that use `mcpServers` and `url`:

```json
{
  "mcpServers": {
    "canopytree": { "type": "http", "url": "https://canopytree.sleakgames.com/mcp" }
  }
}
```

Try `canopy_generate` with `{"preset":"blue-fir","params":{"season":"winter","snowCover":60}}`. The default result is one short studio link per seed. The link stores the preset ID and only the changes; it follows that preset on the deployed site. Use `formats: ["png","glb","json"]` to offer downloads after generation. Open the link in a WebGL2 browser and select a file, or dismiss the dialog to edit. JSON contains the individual tree. The public server does not host binary files or start automatic downloads.

**Deployment:** Vercel rewrites `/mcp` to [api/mcp.js](../api/mcp.js). Deploy the repository root, including the function and the matching studio, using the root npm dependencies. A static `dist/` upload alone cannot serve MCP. Use the HTTPS URL directly to avoid redirecting POST requests. The endpoint is stateless, accepts POST requests up to 32 KiB and rejects foreign browser origins. Use a native MCP client or a client with a server-side connector. A plain GET returns 405. To test locally run `npm run dev` and connect to `http://127.0.0.1:5173/mcp`.

## Connect locally (stdio)

The AI client starts the process. You can leave the studio and development server closed.

From the project root, use Node.js 22.12+ and run:

```sh
npm ci
npm ci --prefix mcp
node mcp/config.js
```

The last command prints JSON with absolute paths for this machine. Merge the `canopytree` entry into your client's `mcpServers` object. If your client uses a form, select **stdio**, use the printed `command` as the executable, and supply the single `args` entry as its argument. Reload the client's MCP connection. Use `node` directly: startup messages from an npm wrapper can interfere with stdio.

For PNG and GLB generation, install Chrome or Edge. The server opens a fresh, sandboxed headless browser per batch and closes it afterward. PNG rendering requires WebGL2. Preset discovery, JSON and link generation work without a browser. No API key or network service is required.

Optional environment variables on the server entry:

| Variable | Purpose |
| --- | --- |
| `CANOPY_OUTPUT` | Absolute output directory. Defaults to `exports/` in the project root. Each call gets a new subdirectory. |
| `CANOPY_BROWSER` | Absolute executable path for a Chromium-based browser when automatic discovery fails. |

## Two tools

**`canopy_catalog`** returns preset IDs grouped by family. Send `{}` for everything or `{"species":"conifer"}` for one family, including its illustrated preset `study-conifer`. To inspect settings, use `{"preset":"blue-fir","group":"scene"}`. Groups are `trunk`, `roots`, `limbs`, `crown`, `leaves`, `details`, `voxel` and `scene`. Omit `group` to see all settings for a preset. Each entry contains its current value and allowed values: `[min,max,step]`, a list of choices, or `"boolean"`.

Use `roots` for `rootLobes` (main root count), `rootFlare`, `rootLength`, `rootThickness`, `rootExposure`, `rootTwist` (degrees), `secondaryRoots`, `buttressHeight` and `rootVariation`.

Tropical adds `propRoots` (0–16, `roots`) and `layerSpread` (0–100, `crown`). Try `{"preset":"banyan","params":{"propRoots":8,"layerSpread":65}}`.

Bamboo uses `trunk` for `caneCount`, `caneHeight` (m), `caneDiameter` (cm), `caneSegments`, `caneSpacing` (cm), `caneFan` (%) and `caneHue` (degrees). Set `sprayStart` (%) in `crown`. Try `{"preset":"jade-bamboo","params":{"caneCount":4,"sprayStart":65}}`.

Baobab adds `trunkSwell` and `shoulderHeight` in `trunk`, `leafCover` in `leaves` and `seedPods` in `details`. Try `{"preset":"african-baobab","params":{"leafCover":25,"seedPods":12}}`.

Bonsai adds `trunkBend`, `cascade`, `padDepth` and the `details` controls `planter`, `potHue`, `potDepth`. Try `{"preset":"cloud-juniper","params":{"trunkBend":-75,"potHue":220}}`. The preset ID `bonsai` still selects the original Broadleaf look.

Mangrove adds `stiltHeight`, `rootArch` and `forkHeight` in `roots`, and `propagules` in `details`. Try `{"preset":"red-mangrove","params":{"stiltHeight":60,"secondaryRoots":8,"forkHeight":70,"propagules":12}}`.

Fruit adds `fruitShape`, `fruitCluster` (1–5 per bunch), `fruitSize` (radius in cm), `stemLength` (%) and `ripeness` (%) in `details`. `fruits` sets the total requested count. Try `{"preset":"sweet-cherry","params":{"fruits":48,"fruitCluster":4,"ripeness":85}}`.

Cactus uses `cactusForm`, `cactusHue`, `ribCount` and `ribDepth` in `trunk`, `stemCount` in `limbs`, and `spineDensity`, `spineLength`, `cactusBlooms`, `cactusBloomSize` and `petalHue` in `details`. Try `{"preset":"prickly-pear","params":{"stemCount":9,"cactusBlooms":4,"petalHue":28}}`.

Fantasy uses `fantasyForm` (`grove`, `veil`, `cap`) and `spiral` in `trunk`, `canopyHue` in `crown`, and `glow`, `glowHue`, `runes`, `crystals` and `wisps` in `details`. GLBs retain emission and omit wisps. Try `{"preset":"crystal-bloom","params":{"crystals":16,"glowHue":150}}`.

Use `leaves` to check species-specific variation controls. For example, `{"preset":"silver-maple","params":{"leafShape":"maple","secondaryShape":"lance","leafMix":30,"clusterColor":15}}` mixes about 30% lance leaves into a maple canopy.

Use `details` for compatible decorations, e.g. `{"preset":"reference","params":{"moss":0.6,"vines":2,"mushrooms":9,"fallenLeaves":60}}`. Snow stays in `scene`, and Flowering blossoms and Palm coconuts stay in `crown`.

**`canopy_generate`** accepts just the changes from a built-in preset. This example generates three variants in a single call:

```json
{
  "preset": "blue-fir",
  "seed": "ridge",
  "count": 3,
  "params": { "season": "winter", "snowCover": 60, "quality": 50, "wind": 0.4 },
  "formats": ["png", "glb", "json"],
  "transparent": true,
  "animated": true
}
```

- Defaults: `reference` (Cushion Oak), the preset's seed and one tree. Local defaults to a centered 1024×1024 PNG; HTTP defaults to a link. `width` and `height` accept 128–4096 pixels; height defaults to width. `transparent` hides the studio and ground details.
- `count` accepts 1–10. A batch appends `-1`, `-2`, … to the normalized seed, shortening the base to fit 48 characters. To reproduce one variant, pass the returned seed with `count: 1` and the same preset and overrides.
- `glb` is static by default. Set `animated: true` and positive `params.wind` for the 12-second wind loop. Detailed or voxelized models can take longer; allow up to three minutes of rendering per batch and adjust the client's timeout accordingly.

### Local file handling

- `json` saves one `presets.json` library for **Import** in the studio. `link` returns a share URL for each tree. Only request links when needed: they include the encoded settings. A deployed studio may run a different generator version.
- Responses give the absolute `directory` once, file names relative to that directory, and seeds. Rendered trees also include leaf, branch and triangle counts. The tool never sends image or model bytes to the AI. Clients need local filesystem access to open the files.
- Calls run sequentially. The server chooses file names, rejects unknown controls and out-of-range values, and removes unfinished batch directories on errors. Keep the output directory private to the local user.

## Verify

Run `npm --prefix mcp test` for HTTP and stdio client tests with a temporary output folder. They exercise tool discovery, errors, preset round trips and render exports. Restart the local MCP process after editing generator code: the browser bundle is built in memory on first render and reused.
