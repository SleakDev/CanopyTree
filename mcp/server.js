import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { encodeState, serializePresets } from '../src/state.js';
import { createServer } from './tools.js';

const output = resolve(process.env.CANOPY_OUTPUT || fileURLToPath(new URL('../exports/', import.meta.url)));
const shutdown = new AbortController();

async function generate(items, input, signal) {
  signal.throwIfAborted();
  const { formats, preset } = input;
  const assets = formats.filter(format => format === 'png' || format === 'glb');
  const result = {};
  if (assets.length || formats.includes('json')) {
    await mkdir(output, { recursive: true });
    result.directory = await mkdtemp(join(output, `${preset}-`));
  }
  try {
    if (assets.length) {
      const { renderBatch } = await import('./browser.js');
      await renderBatch(items, input, result.directory, signal);
    }
    signal.throwIfAborted();
    if (formats.includes('json')) {
      result.library = 'presets.json';
      await writeFile(join(result.directory, result.library), serializePresets(items), { flag: 'wx' });
    }
    result.trees = items.map(({ name, params, stats }) => ({
      seed: params.seed, ...stats,
      ...(assets.length ? { files: assets.map(ext => `${name}.${ext}`) } : {}),
      ...(formats.includes('link') ? { link: `https://canopytree.sleakgames.com/#${encodeState(params)}` } : {}),
    }));
    return result;
  } catch (error) {
    if (result.directory) await rm(result.directory, { recursive: true, force: true });
    throw error;
  }
}

// Queue batches to bound peak memory, including voxel and animated GLB builds.
let queue = Promise.resolve();
const server = createServer((items, input, signal) => {
  const combined = AbortSignal.any([signal, shutdown.signal]);
  const task = queue.then(() => generate(items, input, combined));
  queue = task.catch(() => {});
  return task;
});
server.server.onclose = () => shutdown.abort();
await server.connect(new StdioServerTransport());
