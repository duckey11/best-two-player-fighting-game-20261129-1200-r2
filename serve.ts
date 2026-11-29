// serve.ts — tiny static server for local play-testing only.
// Serves game/ on localhost so a headless browser can load it offline.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = new URL('./game/', import.meta.url).pathname;
const port = parseInt(process.env.PORT || '8901', 10);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(root, url === '/' ? 'index.html' : url);
  if (!existsSync(file) || !file.startsWith(root)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`serving game/ on http://127.0.0.1:${port}`));
