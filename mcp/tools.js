import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  PARAM_GROUPS, PARAM_META, PRESETS, SPECIES, presetsForSpecies, controlsForSpecies,
  normalizeParams,
} from '../src/state.js';

const presetId = z.string().max(64);
const reply = data => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

function presetById(id) {
  const preset = PRESETS.find(item => item.id === id);
  if (!preset) throw new Error('Unknown preset. Call canopy_catalog for IDs.');
  return preset;
}

function controls(preset, groupId) {
  const keys = [];
  for (const group of PARAM_GROUPS) {
    if (groupId && groupId !== group.id) continue;
    keys.push(...controlsForSpecies(group, preset.species, preset.params));
    if (group.id === 'scene') keys.push('groundProps');
  }
  return keys.filter(key => key !== 'voxelPreview');
}

function limits(key) {
  const meta = PARAM_META[key];
  if (meta.type === 'toggle') return 'boolean';
  if (meta.type === 'options') return meta.options.map(option => option.value);
  return [meta.min, meta.max, meta.step];
}

const catalog = {
  description: 'List preset IDs by species. With preset, return controls as [current, [min,max,step] or choices or boolean]. Filter by group to save tokens.',
  inputSchema: z.strictObject({
    species: z.enum(SPECIES.map(item => item.id)).optional(),
    preset: presetId.optional(),
    group: z.enum(PARAM_GROUPS.map(item => item.id)).optional(),
  }),
  annotations: { readOnlyHint: true, openWorldHint: false },
};

function inspect({ species, preset, group }) {
  if (!preset) {
    if (group) throw new Error('Specify a preset to inspect a control group.');
    return reply(Object.fromEntries(SPECIES.filter(item => !species || item.id === species)
      .map(({ id }) => [id, presetsForSpecies(id).map(item => item.id)])));
  }
  const look = presetById(preset);
  if (species && species !== look.species) throw new Error(`Preset belongs to ${look.species}.`);
  return reply({
    name: look.name, species: look.species, seed: look.seed,
    params: Object.fromEntries(controls(look, group).map(key => [key, [look.params[key], limits(key)]])),
  });
}

function treeParams({ preset, seed, params, animated, formats }) {
  const look = presetById(preset);
  const allowed = new Set(controls({ ...look, params: { ...look.params, ...params } }));
  for (const [key, value] of Object.entries(params)) {
    if (!allowed.has(key)) throw new Error(`Unknown control ${key.slice(0, 60)} for ${preset}. Check canopy_catalog.`);
    const { type, min, max, step } = PARAM_META[key];
    const valid = type === 'toggle' ? typeof value === 'boolean'
      : type === 'options' ? limits(key).includes(value)
      : typeof value === 'number' && value >= min && value <= max
        && Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-6;
    if (!valid) throw new Error(`Invalid ${key}. Expected ${JSON.stringify(limits(key))}.`);
  }
  const result = normalizeParams({ ...look.params, ...params, seed: seed ?? look.seed });
  if (animated && (!formats.includes('glb') || !result.wind)) {
    throw new Error('Animation requires glb and positive wind.');
  }
  if (params.snowCover !== undefined && result.season !== 'winter') {
    throw new Error('snowCover requires season: winter.');
  }
  return result;
}

function variants(input) {
  const { count, preset } = input;
  const base = treeParams(input);
  return Array.from({ length: count }, (_, i) => {
    const suffix = count === 1 ? '' : `-${i + 1}`;
    const seed = base.seed.slice(0, 48 - suffix.length) + suffix;
    return { name: preset + suffix, params: { ...base, seed } };
  });
}

export function createServer(generate, { remote = false } = {}) {
  const server = new McpServer({ name: 'canopytree', version: '1.0.0' });
  server.registerTool('canopy_catalog', catalog, inspect);
  const inputSchema = z.strictObject({
    preset: presetId.default('reference'),
    seed: z.string().max(48).regex(/[a-z0-9_]/i).optional(),
    params: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).default({}),
    formats: z.array(z.enum(['png', 'glb', 'json', 'link'])).min(1).max(4).default([remote ? 'link' : 'png']),
    count: z.number().int().min(1).max(10).default(1),
    width: z.number().int().min(128).max(4096).default(1024),
    height: z.number().int().min(128).max(4096).optional(),
    transparent: z.boolean().default(false),
    animated: z.boolean().default(false),
  });
  const description = remote
    ? 'Return editable CanopyTree website links. Request png, glb or json for download buttons in the browser. Files render when opened.'
    : 'Generate local tree files. json saves an importable library; link returns studio URLs.';
  server.registerTool('canopy_generate', {
    description: `${description} Supply only changed params, e.g. {season:"winter",snowCover:75,quality:50}. count>1 numbers seeds. PNG defaults to 1024 square.`,
    inputSchema,
    annotations: { readOnlyHint: remote, destructiveHint: false, openWorldHint: false },
  }, async (input, extra) => {
    const options = { ...input, height: input.height ?? input.width, formats: [...new Set(input.formats)] };
    return reply(await generate(variants(options), options, extra.signal));
  });
  return server;
}
