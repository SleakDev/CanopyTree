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
import { PRESETS, decodeState, parsePresetFile } from '../src/state.js';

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
  const scene = await call('canopy_catalog', { preset: 'reference', group: 'scene' });
  assert.deepEqual(scene.params.snowCover[1], [0, 100, 1]);
  for (const args of [
    { preset: '../escape' }, { params: { quality: 101 } }, { params: { leafSiz: 1 } },
    { count: 11 }, { params: { voxelPreview: true } }, { output: '../other' },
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
  });
  const library = parsePresetFile(await readFile(join(batch.directory, batch.library), 'utf8'));
  assert.deepEqual(batch.trees.map(item => item.seed), ['forest-1', 'forest-2']);
  for (const [i, item] of batch.trees.entries()) {
    assert.deepEqual(decodeState(new URL(item.link).hash.slice(1)).params, library[i].params);
  }
  const rendered = await call('canopy_generate', {
    params: { season: 'winter', snowCover: 75, quality: 0, wind: 0.5 },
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
  for (const name of ['TrunkAndBranches', 'Foliage', 'CanopySnow', 'Snow']) {
    assert.ok(model.nodes.some(node => node.name === name));
  }
});
