import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer } from '../mcp/tools.js';
import { studioHash } from '../src/state.js';

const website = 'https://canopytree.sleakgames.com';
const maxBytes = 32768;

// Only return recipes. The public endpoint never spawns a browser, writes
// files, or stores client state across requests or serverless instances.
export default async function handler(req, res) {
  const local = !process.env.VERCEL && req.headers.host === '127.0.0.1:5173';
  const origin = local ? 'http://127.0.0.1:5173' : website;
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers.origin && req.headers.origin !== origin) {
    res.writeHead(403).end();
    return;
  }
  if (req.method !== 'POST') {
    res.writeHead(405, { Allow: 'POST' }).end();
    return;
  }
  if (Number(req.headers['content-length']) > maxBytes) {
    res.writeHead(413).end();
    return;
  }
  const server = createServer((items, options) => ({
    trees: items.map(({ params }) => ({
      seed: params.seed, link: `${origin}/#${studioHash(params, options)}`,
    })),
  }), { remote: true });
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, enableJsonResponse: true, maxRequestBodySize: maxBytes,
  });
  try {
    await server.connect(transport);
    // Vercel may have parsed the body already; the local middleware streams it.
    const body = req.body;
    if (body !== undefined && Buffer.byteLength(JSON.stringify(body)) > maxBytes) {
      res.writeHead(413).end();
      return;
    }
    await transport.handleRequest(req, res, body);
  } catch {
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'MCP request failed' } }));
  } finally {
    await server.close();
  }
}
