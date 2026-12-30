import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import handler from '../api/mcp.js';
import { PRESETS, decodeState, encodeState, parsePresetFile } from '../src/state.js';

test('legacy style links expand into independently editable settings', () => {
  const { params } = decodeState('tree=crystal-bloom&illustrated=true&hangingRoots=6');
  assert.equal(params.pendants, 6);
  assert.equal(params.hangingRoots, 0);
  assert.equal(params.crownLayout, 'rings');
  assert.equal('illustrated' in params, false);
  params.pendants = 0;
  params.hangingRoots = 4;
  assert.deepEqual(decodeState(encodeState(params)).params, params);
  const disabled = decodeState('tree=study-bonsai&illustrated=false');
  assert.equal(disabled.params.potShape, 'oval');
  assert.equal(disabled.params.fitView, 'close');
});

test('stateless website MCP with parsed and streaming requests', async t => {
  const app = createServer(async (req, res) => {
    if (req.url === '/parsed' && req.method === 'POST') {
      let text = '';
      for await (const chunk of req) text += chunk;
      req.body = JSON.parse(text);
    }
    await handler(req, res);
  });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => app.close());
  const origin = `http://127.0.0.1:${app.address().port}`;
  for (const path of ['/mcp', '/parsed']) {
    const client = new Client({ name: 'web-test', version: '1.0.0' });
    try {
      await client.connect(new StreamableHTTPClientTransport(new URL(origin + path)));
      const tools = await client.listTools();
      assert.equal(tools.tools.length, 2);
      const call = args => client.callTool({ name: 'canopy_generate', arguments: args });
      const defaults = await call({});
      assert.equal(JSON.parse(defaults.content[0].text).trees[0].link, 'https://canopytree.sleakgames.com/#tree=reference');
      const result = await call({
        preset: 'blue-fir', seed: 'hill', count: 2, params: { season: 'winter', snowCover: 40, groundProps: false },
        formats: ['png', 'glb', 'json'], width: 512, height: 256, animated: true, transparent: true,
      });
      assert.ok(!result.isError, result.content[0].text);
      const { trees, directory } = JSON.parse(result.content[0].text);
      assert.equal(directory, undefined);
      assert.equal(trees.length, 2);
      for (const [i, tree] of trees.entries()) {
        const state = decodeState(new URL(tree.link).hash.slice(1));
        assert.equal(state.params.seed, `hill-${i + 1}`);
        assert.equal(state.params.groundProps, false);
        assert.equal(state.params.snowCover, 40);
        assert.deepEqual(state.downloads, {
          formats: ['png', 'glb', 'json'], width: 512, height: 256, animated: true, transparent: true,
        });
      }
      assert.ok((await call({ preset: 'invalid' })).isError);
    } finally {
      await client.close();
    }
  }
  assert.equal((await fetch(origin + '/mcp')).status, 405);
  assert.equal((await fetch(origin + '/mcp', { method: 'POST', headers: { Origin: 'https://example.org' } })).status, 403);
  assert.equal((await fetch(origin + '/mcp', { method: 'POST', body: 'x'.repeat(32769) })).status, 413);
});

test('stdio discovery, validation, recipe round trips and real exports', async t => {
  const output = await mkdtemp(join(tmpdir(), 'canopy-mcp-'));
  const client = new Client({ name: 'canopy-smoke', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(output, { recursive: true, force: true });
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.js', import.meta.url))],
    cwd: tmpdir(),
    env: { CANOPY_OUTPUT: output, ...(process.env.CANOPY_BROWSER ? { CANOPY_BROWSER: process.env.CANOPY_BROWSER } : {}) },
  }));
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, result.content[0].text);
    return JSON.parse(result.content[0].text);
  };
  assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), ['canopy_catalog', 'canopy_generate']);
  const catalog = await call('canopy_catalog', {});
  assert.equal(Object.values(catalog).flat().length, PRESETS.length);
  assert.equal(Object.keys(catalog).length, 15);
  assert.equal(catalog.studies, undefined);
  assert.equal(catalog.palm.length, 5);
  assert.equal(catalog.savanna.length, 7);
  assert.equal(catalog.tropical.length, 7);
  assert.equal(catalog.bamboo.length, 6);
  assert.equal(catalog.baobab.length, 5);
  assert.equal(catalog.bonsai.length, 7);
  assert.equal(catalog.mangrove.length, 6);
  assert.equal(catalog.fruit.length, 7);
  assert.equal(catalog.cactus.length, 7);
  assert.equal(catalog.fantasy.length, 10);
  for (const [family, ids] of Object.entries(catalog)) {
    const expected = family === 'fantasy' ? ['study-dusk', 'study-tide']
      : ['palm', 'savanna'].includes(family) ? [] : [`study-${family}`];
    assert.deepEqual(ids.filter(id => id.startsWith('study-')), expected);
  }
  const magic = await call('canopy_catalog', { preset: 'crystal-bloom', group: 'details' });
  assert.deepEqual(magic.params.crystals, [24, [0, 30, 1]]);
  const cap = await call('canopy_catalog', { preset: 'glowing-mushroom', group: 'leaves' });
  assert.deepEqual(cap.params, {});
  const cactus = await call('canopy_catalog', { preset: 'saguaro', group: 'trunk' });
  assert.deepEqual(cactus.params.cactusForm, ['arms', ['arms', 'pipes', 'pad', 'barrel', 'rosette']]);
  assert.deepEqual(cactus.params.ribCount, [12, [5, 20, 1]]);
  const pads = await call('canopy_catalog', { preset: 'prickly-pear', group: 'details' });
  assert.deepEqual(pads.params.cactusBlooms, [5, [0, 12, 1]]);
  assert.ok(!('fruits' in pads.params));
  const orchard = await call('canopy_catalog', { preset: 'sweet-cherry', group: 'details' });
  assert.deepEqual(orchard.params.fruitShape, ['cherry', ['apple', 'pear', 'orange', 'lemon', 'cherry', 'plum']]);
  assert.deepEqual(orchard.params.fruitCluster, [3, [1, 5, 1]]);
  assert.deepEqual(orchard.params.ripeness, [100, [0, 100, 1]]);
  const stilts = await call('canopy_catalog', { preset: 'red-mangrove', group: 'roots' });
  assert.deepEqual(stilts.params.stiltHeight, [43, [10, 75, 1]]);
  assert.deepEqual(stilts.params.rootArch, [71, [0, 100, 1]]);
  assert.ok(!('propRoots' in stilts.params || 'buttressHeight' in stilts.params));
  const seedlings = await call('canopy_catalog', { preset: 'red-mangrove', group: 'details' });
  assert.deepEqual(seedlings.params.propagules, [16, [0, 36, 1]]);
  assert.ok(catalog.broadleaf.includes('bonsai'));
  const pot = await call('canopy_catalog', { preset: 'cloud-juniper', group: 'details' });
  assert.deepEqual(pot.params.planter, [true, 'boolean']);
  assert.deepEqual(pot.params.potHue[1], [0, 360, 1]);
  assert.ok(!('seedPods' in pot.params));
  const baobab = await call('canopy_catalog', { preset: 'african-baobab', group: 'trunk' });
  assert.deepEqual(baobab.params.trunkSwell, [89, [0, 100, 1]]);
  const bare = await call('canopy_catalog', { preset: 'upside-down-tree', group: 'leaves' });
  assert.deepEqual(bare.params.leafCover, [0, [0, 100, 1]]);
  assert.ok(!('tipDensity' in bare.params));
  const bamboo = await call('canopy_catalog', { preset: 'jade-bamboo', group: 'trunk' });
  assert.deepEqual(bamboo.params.caneCount, [7, [1, 15, 1]]);
  assert.deepEqual(bamboo.params.caneSegments, [10, [4, 18, 1]]);
  assert.ok(!('trunkRadius' in bamboo.params));
  const banyan = await call('canopy_catalog', { preset: 'banyan', group: 'roots' });
  assert.deepEqual(banyan.params.propRoots, [12, [0, 16, 1]]);
  const crown = await call('canopy_catalog', { preset: 'kapok', group: 'crown' });
  assert.deepEqual(crown.params.layerSpread[1], [0, 100, 1]);
  const scene = await call('canopy_catalog', { preset: 'reference', group: 'scene' });
  assert.equal('illustrated' in scene.params, false);
  assert.deepEqual(scene.params.fitView, ['close', ['close', 'wide']]);
  const fans = await call('canopy_catalog', { preset: 'study-tropical', group: 'leaves' });
  assert.deepEqual(fans.params.leafLayout, ['layers', ['sprays', 'layers']]);
  assert.deepEqual(scene.params.snowCover[1], [0, 100, 1]);
  const roots = await call('canopy_catalog', { preset: 'reference', group: 'roots' });
  assert.deepEqual(roots.params.rootTwist, [0, [-75, 75, 1]]);
  assert.deepEqual(roots.params.secondaryRoots, [0, [0, 12, 1]]);
  const leaves = await call('canopy_catalog', { preset: 'reference', group: 'leaves' });
  assert.deepEqual(leaves.params.leafShape, ['oval', ['oval', 'round', 'lance', 'oak', 'maple', 'split']]);
  assert.deepEqual(leaves.params.leafMix, [0, [0, 100, 1]]);
  const details = await call('canopy_catalog', { preset: 'reference', group: 'details' });
  assert.deepEqual(details.params.mushrooms, [0, [0, 24, 1]]);
  const palm = await call('canopy_catalog', { preset: 'coconut-palm', group: 'details' });
  assert.deepEqual(Object.keys(palm.params), ['moss', 'vines', 'mushrooms']);
  const palmLeaves = await call('canopy_catalog', { preset: 'coconut-palm', group: 'leaves' });
  assert.deepEqual(palmLeaves.params.frondCount, [9, [5, 14, 1]]);
  for (const args of [
    { preset: '../escape' }, { params: { quality: 101 } }, { params: { leafSiz: 1 } },
    { count: 11 }, { params: { voxelPreview: true } }, { output: '../other' },
    { params: { secondaryRoots: 13 } },
    { preset: 'reference', params: { propRoots: 4 } },
    { preset: 'saguaro', params: { rootLobes: 4 } },
    { preset: 'saguaro', params: { stemCount: 25 } },
    { preset: 'reference', params: { runes: 1 } },
    { preset: 'arcane-spiral', params: { spiral: 101 } },
    { preset: 'reference', params: { cactusForm: 'pad' } },
    { preset: 'reference', params: { fruitShape: 'apple' } },
    { preset: 'orchard-apple', params: { fruitCluster: 6 } },
    { preset: 'orchard-apple', params: { fruitShape: 'invalid' } },
    { preset: 'banyan', params: { stiltHeight: 55 } },
    { preset: 'red-mangrove', params: { rootArch: 101 } },
    { preset: 'jade-bamboo', params: { rootLength: 100 } },
    { preset: 'reference', params: { caneCount: 8 } },
    { preset: 'reference', params: { seedPods: 4 } },
    { preset: 'bonsai', params: { planter: true } },
    { preset: 'cloud-juniper', params: { cascade: 101 } },
    { preset: 'bottle-baobab', params: { leafCover: 101 } },
    { preset: 'blue-fir', params: { leafShape: 'oak' } },
    { params: { leafShape: 'invalid' } },
    { preset: 'coconut-palm', params: { fruits: 3 } },
  ]) {
    const result = await client.callTool({ name: 'canopy_generate', arguments: args });
    assert.equal(result.isError, true);
  }
  assert.deepEqual(await readdir(output), []);
  const links = await call('canopy_generate', { formats: ['link'] });
  assert.deepEqual(decodeState(new URL(links.trees[0].link).hash.slice(1)).params, PRESETS[0].params);
  assert.deepEqual(await readdir(output), []);
  const batch = await call('canopy_generate', {
    preset: 'blue-fir', count: 2, seed: 'forest', formats: ['json', 'link'],
    params: { rootTwist: -35, rootLength: 185, secondaryRoots: 4 },
  });
  const library = parsePresetFile(await readFile(join(batch.directory, batch.library), 'utf8'));
  assert.deepEqual(batch.trees.map(item => item.seed), ['forest-1', 'forest-2']);
  for (const [i, item] of batch.trees.entries()) {
    assert.equal(library[i].params.rootTwist, -35);
    assert.deepEqual(decodeState(new URL(item.link).hash.slice(1)).params, library[i].params);
  }
  const rendered = await call('canopy_generate', {
    params: {
      season: 'winter', snowCover: 75, quality: 0, wind: 0.5, buttressHeight: 65, secondaryRoots: 5,
      leafShape: 'maple', secondaryShape: 'oak', leafMix: 45, sizeVariation: 30,
      clusterColor: 15, leafGradient: -48, clumping: 60, canopyGaps: 50, tipDensity: 150,
      moss: 0.6, knots: 3, vines: 2, hangingRoots: 5, flowers: 20, fruits: 12, mushrooms: 8, fallenLeaves: 35,
    },
    formats: ['png', 'glb'], width: 384, height: 256, transparent: true, animated: true,
  });
  const [tree] = rendered.trees;
  assert.ok(tree.leaves > 0);
  const [png, glb] = await Promise.all(tree.files.map(file => readFile(join(rendered.directory, file))));
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [384, 256]);
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(8), glb.length);
  const model = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  assert.equal(model.animations[0].name, 'Wind');
  for (const name of ['TrunkAndBranches', 'Foliage', 'CanopySnow', 'Snow', 'Vines', 'HangingRoots', 'Fruits']) {
    assert.ok(model.nodes.some(node => node.name === name && node.skin !== undefined));
  }
  for (const name of ['Mushrooms', 'FallenLeaves']) {
    assert.ok(model.nodes.some(node => node.name === name && node.skin === undefined));
  }
  assert.ok(!model.nodes.some(node => node.name === 'Blossoms'));
});
