import { defineConfig } from 'vite';
import handler from './api/mcp.js';

function mountMcp(server) {
  server.middlewares.use('/mcp', handler);
}

export default defineConfig({
  plugins: [{ name: 'canopy-mcp', configureServer: mountMcp, configurePreviewServer: mountMcp }],
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
  },
});
