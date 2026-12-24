import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
let script;

// Bundle in memory once per server. No HTTP listener or filesystem route.
async function bundle() {
  const [result] = await build({
    root, configFile: false, envFile: false, publicDir: false, logLevel: 'silent',
    build: {
      write: false, target: 'es2022', minify: false,
      lib: { entry: join(root, 'mcp/renderer.js'), formats: ['iife'], name: 'CanopyRenderer' },
    },
  });
  return result.output[0].code;
}

async function launch() {
  const executablePath = process.env.CANOPY_BROWSER;
  const channels = process.platform === 'win32' ? ['msedge', 'chrome'] : ['chrome', 'msedge'];
  const choices = executablePath ? [{ executablePath }] : [...channels.map(channel => ({ channel })), {}];
  for (const choice of choices) {
    try {
      return await chromium.launch({ ...choice, headless: true, chromiumSandbox: true });
    } catch {
      // Try the next installed browser without installing or modifying anything.
    }
  }
  throw new Error('Cannot launch a sandboxed browser. Install Chrome or Edge, or set CANOPY_BROWSER to a Chromium executable.');
}

export async function renderBatch(items, options, directory, signal) {
  script ??= await bundle();
  signal.throwIfAborted();
  const browser = await launch();
  const close = () => browser.close().catch(() => {});
  signal.addEventListener('abort', close, { once: true });
  const timeout = AbortSignal.timeout(180000);
  timeout.addEventListener('abort', close, { once: true });
  try {
    signal.throwIfAborted();
    const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
    await page.route('**/*', route => route.abort());
    await page.setContent('<!doctype html><body style="margin:0;width:100vw;height:100vh"></body>');
    await page.addScriptTag({ content: script });
    for (const item of items) {
      item.stats = await page.evaluate(input => window.renderTree(input), { params: item.params, options });
      for (const format of options.formats) {
        if (format !== 'glb' && format !== 'png') continue;
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.evaluate(type => window.downloadTree(type), format),
        ]);
        await download.saveAs(join(directory, `${item.name}.${format}`));
        await download.delete();
      }
    }
  } catch (error) {
    if (timeout.aborted) throw new Error('Rendering exceeded 180 seconds. Reduce count, quality or voxel resolution.');
    signal.throwIfAborted();
    throw error;
  } finally {
    timeout.removeEventListener('abort', close);
    signal.removeEventListener('abort', close);
    await close();
  }
}
