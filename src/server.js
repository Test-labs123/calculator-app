// Tiny static server for the browser UI: npm start, then open http://localhost:3000
// Also a small JSON API: POST /api/calc evaluates an expression and saves it to the
// user's history; GET /api/history?user=<name> returns their last 10 calculations.
// History is public by design: there is no sign-in, the user name is just a label
// the client chooses, so anyone can read or add to any name's history. Don't store
// anything private in it.
import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir, readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate } from './calculator.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// Fixed allowlist of served files, so no path from the URL ever reaches the filesystem.
const files = {
  '/': 'public/index.html',
  '/app.js': 'public/app.js',
  '/style.css': 'public/style.css',
  '/calculator.js': 'src/calculator.js',
};

export const HISTORY_LIMIT = 10;
const MAX_BODY_BYTES = 4096;
const MAX_USERS = 1000;
// User names become file names, so only a short safe set of characters is allowed,
// and they are lower-cased so "Alice" and "alice" are the same user on every
// filesystem (case-insensitive ones would otherwise share one file between them).
const USER_RE = /^[A-Za-z0-9_-]{1,32}$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
}

function checkUser(user) {
  if (typeof user !== 'string' || !USER_RE.test(user)) {
    throw new HttpError(400, 'user must be 1-32 letters, digits, "-" or "_"');
  }
  return user.toLowerCase();
}

// Reads the body without ever destroying the socket: an oversized body is drained
// (not buffered) so the 413 response still reaches the client.
async function readJsonBody(req) {
  if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
    req.resume();
    throw new HttpError(413, 'Request body too large');
  }
  const chunks = await new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const parts = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) tooLarge = true;
      else parts.push(chunk);
    });
    req.on('end', () => (tooLarge ? reject(new HttpError(413, 'Request body too large')) : resolve(parts)));
    req.on('error', reject);
  });
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body must be JSON');
  }
}

export function createApp({ historyDir = join(root, 'data', 'history'), maxUsers = MAX_USERS } = {}) {
  const historyFile = (user) => join(historyDir, `${checkUser(user)}.json`);

  async function loadHistory(user) {
    try {
      return JSON.parse(await readFile(historyFile(user), 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
  }

  // Read-modify-write of a user's file is serialised per user, so two calculations
  // arriving together can't both read the old history and lose one of the entries.
  const pending = new Map();

  // The endpoint is public, so the number of history files is capped: a new name is
  // refused once maxUsers names exist. The set of names is loaded once and then
  // updated synchronously, so concurrent requests cannot overshoot the cap.
  let users;
  async function knownUsers() {
    users ??= readdir(historyDir)
      .then((names) => new Set(names.filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5))))
      .catch((err) => {
        if (err.code === 'ENOENT') return new Set();
        users = undefined;
        throw err;
      });
    return users;
  }

  async function saveCalculation(name, expr, result) {
    const user = checkUser(name);
    const known = await knownUsers();
    if (!known.has(user)) {
      if (known.size >= maxUsers) throw new HttpError(507, 'History is full: no new user names are accepted');
      known.add(user);
    }
    const run = (pending.get(user) ?? Promise.resolve()).catch(() => {}).then(async () => {
      await mkdir(historyDir, { recursive: true });
      const history = await loadHistory(user);
      history.push({ expr, result, at: new Date().toISOString() });
      // write a temp file and rename it over the old one, so a crash part-way
      // through can never leave a truncated, unreadable history file
      const target = historyFile(user);
      const tmp = `${target}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(history.slice(-HISTORY_LIMIT)));
      await rename(tmp, target);
    });
    pending.set(user, run);
    run.finally(() => {
      if (pending.get(user) === run) pending.delete(user);
    }).catch(() => {});
    return run;
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'POST' && url.pathname === '/api/calc') {
      const body = await readJsonBody(req);
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'Request body must be a JSON object');
      }
      const { user, expr } = body;
      checkUser(user);
      if (typeof expr !== 'string') throw new HttpError(400, 'expr must be a string');
      let result;
      try {
        result = evaluate(expr);
      } catch (err) {
        throw new HttpError(400, err.message);
      }
      if (!Number.isFinite(result)) throw new HttpError(400, 'Result is not a finite number');
      await saveCalculation(user, expr, result);
      return json(res, 200, { result });
    }

    if (req.method === 'GET' && url.pathname === '/api/history') {
      return json(res, 200, await loadHistory(url.searchParams.get('user')));
    }

    const rel = files[url.pathname];
    if (!rel) return res.writeHead(404).end('Not found');
    const body = await readFile(join(root, rel));
    res.writeHead(200, { 'Content-Type': types[extname(rel)] }).end(body);
  }

  return createServer((req, res) => {
    handle(req, res).catch((err) => {
      if (res.headersSent) return res.destroy();
      if (err instanceof HttpError) return json(res, err.status, { error: err.message });
      console.error(err);
      json(res, 500, { error: 'Internal error' });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`Calculator on http://localhost:${port}`));
}
