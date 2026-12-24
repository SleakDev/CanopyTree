import { fileURLToPath } from 'node:url';

const canopytree = {
  command: process.execPath,
  args: [fileURLToPath(new URL('./server.js', import.meta.url))],
};
console.log(JSON.stringify({ mcpServers: { canopytree } }, null, 2));
