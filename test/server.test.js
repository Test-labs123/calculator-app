import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp, HISTORY_LIMIT } from '../src/server.js';

let server, base, dir, small, smallBase, smallDir;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'calc-history-'));
  server = createApp({ historyDir: dir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  smallDir = await mkdtemp(join(tmpdir(), 'calc-small-'));
  small = createApp({ historyDir: smallDir, maxUsers: 2 });
  await new Promise((resolve) => small.listen(0, '127.0.0.1', resolve));
  smallBase = `http://127.0.0.1:${small.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
  await new Promise((resolve) => small.close(resolve));
  await rm(smallDir, { recursive: true, force: true });
});

const calc = (body) =>
  fetch(`${base}/api/calc`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

test('POST /api/calc evaluates and records history', async () => {
  const res = await calc(JSON.stringify({ user: 'alice', expr: '2 + 3 * 4' }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { result: 14 });
  const history = await (await fetch(`${base}/api/history?user=alice`)).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].expr, '2 + 3 * 4');
});

test('history keeps only the last 10 calculations', async () => {
  for (let i = 1; i <= HISTORY_LIMIT + 3; i++) await calc(JSON.stringify({ user: 'bob', expr: `${i}` }));
  const history = await (await fetch(`${base}/api/history?user=bob`)).json();
  assert.equal(history.length, HISTORY_LIMIT);
  assert.equal(history.at(-1).expr, String(HISTORY_LIMIT + 3));
});

test('unknown user has an empty history, not a crash', async () => {
  const res = await fetch(`${base}/api/history?user=nobody`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test('user names cannot escape the history folder', async () => {
  for (const user of ['../../package', '..%2F..%2Fpackage', 'a/b', '', 'x'.repeat(33)]) {
    const res = await fetch(`${base}/api/history?user=${user}`);
    assert.equal(res.status, 400, user);
  }
  const res = await calc(JSON.stringify({ user: '../evil', expr: '1' }));
  assert.equal(res.status, 400);
  assert.equal((await fetch(`${base}/api/history`)).status, 400);
});

test('bad bodies get 4xx, not a crash', async () => {
  assert.equal((await calc('not json')).status, 400);
  assert.equal((await calc(JSON.stringify({ user: 'carol', expr: 42 }))).status, 400);
  assert.equal((await calc(JSON.stringify({ user: 'carol', expr: '1 +' }))).status, 400);
  assert.equal((await calc(JSON.stringify({ user: 'carol', expr: '1'.repeat(5000) }))).status, 413);
  // the server is still up
  assert.equal((await fetch(`${base}/`)).status, 200);
});

test('JSON bodies that are not objects get 400', async () => {
  for (const body of ['null', '[]', '"text"', '42']) {
    assert.equal((await calc(body)).status, 400, body);
  }
});

test('non-finite results are rejected, not saved', async () => {
  const res = await calc(JSON.stringify({ user: 'dave', expr: '9'.repeat(400) }));
  assert.equal(res.status, 400);
  assert.deepEqual(await (await fetch(`${base}/api/history?user=dave`)).json(), []);
});

test('calculations sent together are all recorded', async () => {
  await Promise.all(Array.from({ length: 8 }, (_, i) => calc(JSON.stringify({ user: 'erin', expr: `${i}` }))));
  const history = await (await fetch(`${base}/api/history?user=erin`)).json();
  assert.equal(history.length, 8);
  assert.deepEqual(history.map((h) => h.expr).sort(), ['0', '1', '2', '3', '4', '5', '6', '7']);
});

test('an oversized streamed body still gets a 413 response', async () => {
  const { request } = await import('node:http');
  const status = await new Promise((resolve, reject) => {
    const req = request(`${base}/api/calc`, { method: 'POST', headers: { 'Transfer-Encoding': 'chunked' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    for (let i = 0; i < 10; i++) req.write('x'.repeat(1000));
    req.end();
  });
  assert.equal(status, 413);
});

test('user names are case-insensitive', async () => {
  await calc(JSON.stringify({ user: 'Frank', expr: '1' }));
  await calc(JSON.stringify({ user: 'frank', expr: '2' }));
  const history = await (await fetch(`${base}/api/history?user=FRANK`)).json();
  assert.deepEqual(history.map((h) => h.expr), ['1', '2']);
});

test('new user names are refused once the cap is reached', async () => {
  const post = (user) =>
    fetch(`${smallBase}/api/calc`, { method: 'POST', body: JSON.stringify({ user, expr: '1' }) }).then((r) => r.status);
  const names = ['u1', 'u2', 'u3', 'u4'];
  const statuses = await Promise.all(names.map(post));
  assert.deepEqual([...statuses].sort(), [200, 200, 507, 507]);
  // a name that was accepted keeps working after the cap is reached
  const accepted = names[statuses.indexOf(200)];
  assert.equal(await post(accepted), 200);
});
