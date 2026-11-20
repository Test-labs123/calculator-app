// Tiny static server for the browser UI: npm start, then open http://localhost:3000
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.env.PORT || 3000;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// Fixed allowlist of served files, so no path from the URL ever reaches the filesystem.
const files = {
  '/': 'public/index.html',
  '/app.js': 'public/app.js',
  '/style.css': 'public/style.css',
  '/calculator.js': 'src/calculator.js',
};

createServer(async (req, res) => {
  const rel = files[new URL(req.url, 'http://localhost').pathname];
  if (!rel) {
    res.writeHead(404).end('Not found');
    return;
  }
  const body = await readFile(join(root, rel));
  res.writeHead(200, { 'Content-Type': types[extname(rel)] }).end(body);
}).listen(port, () => console.log(`Calculator on http://localhost:${port}`));
