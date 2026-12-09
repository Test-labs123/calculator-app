// Tiny static server for the browser UI: npm start, then open http://localhost:3000
// Also a small JSON API: POST /api/calc evaluates an expression and saves it to the
// user's history; GET /api/history?user=<name> returns their last 10 calculations.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate } from './calculator.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const historyDir = join(root, 'data', 'history');
const port = process.env.PORT || 3000;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// Fixed allowlist of served files, so no path from the URL ever reaches the filesystem.
const files = {
  '/': 'public/index.html',
  '/app.js': 'public/app.js',
  '/style.css': 'public/style.css',
  '/calculator.js': 'src/calculator.js',
};

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
}

async function loadHistory(user) {
  return JSON.parse(await readFile(join(historyDir, `${user}.json`), 'utf8'));
}

async function saveCalculation(user, expr, result) {
  await mkdir(historyDir, { recursive: true });
  let history = [];
  try {
    history = await loadHistory(user);
  } catch {}
  history.push({ expr, result, at: new Date().toISOString() });
  await writeFile(join(historyDir, `${user}.json`), JSON.stringify(history.slice(-11)));
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (req.method === 'POST' && url.pathname === '/api/calc') {
    const { user, expr } = await readBody(req);
    try {
      const result = evaluate(expr);
      await saveCalculation(user, expr, result);
      json(res, 200, { result });
    } catch (err) {
      json(res, 400, { error: err.message });
    }
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/history') {
    json(res, 200, await loadHistory(url.searchParams.get('user')));
    return;
  }

  const rel = files[url.pathname];
  if (!rel) {
    res.writeHead(404).end('Not found');
    return;
  }
  const body = await readFile(join(root, rel));
  res.writeHead(200, { 'Content-Type': types[extname(rel)] }).end(body);
}).listen(port, () => console.log(`Calculator on http://localhost:${port}`));
