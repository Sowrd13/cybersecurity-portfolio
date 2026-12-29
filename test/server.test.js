'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server/server');

const good = { name: 'Ayesha', email: 'ayesha@example.com', subject: 'Internship', message: 'Hello, I would like to talk about an internship.' };

function start(options) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-'));
  const server = createApp({ dataDir, mailer: null, ...options }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, raw) => fetch(`${base}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw || JSON.stringify(body)
  });
  const saved = () => {
    const file = path.join(dataDir, 'messages.jsonl');
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  };
  return { server, base, post, saved, close: () => server.close() };
}

test('health check responds', async () => {
  const t = start();
  const res = await fetch(`${t.base}/api/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  t.close();
});

test('sends security headers and hides the framework', async () => {
  const t = start();
  const res = await fetch(`${t.base}/main.html`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
  t.close();
});

test('serves every page and the shared assets', async () => {
  const t = start();
  for (const p of ['/', '/index.html', '/main.html', '/about.html', '/projects.html', '/contact.html', '/assets/css/projects.css', '/assets/js/contact.js', '/robots.txt']) {
    assert.equal((await fetch(t.base + p)).status, 200, p);
  }
  t.close();
});

test('saves a valid message', async () => {
  const t = start();
  const res = await t.post(good);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  const rows = t.saved();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'ayesha@example.com');
  assert.ok(rows[0].id && rows[0].receivedAt);
  t.close();
});

test('rejects an invalid message with a clear error and saves nothing', async () => {
  const t = start();
  const res = await t.post({ ...good, email: 'nope' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.ok(body.errors.email);
  assert.equal(t.saved().length, 0);
  t.close();
});

test('the spam-trap field makes the server pretend success but save nothing', async () => {
  const t = start();
  const res = await t.post({ ...good, website: 'http://spam.example' });
  assert.equal(res.status, 200);
  assert.equal(t.saved().length, 0);
  t.close();
});

test('rate limits repeated messages', async () => {
  const t = start({ rateLimitMax: 3 });
  const codes = [];
  for (let i = 0; i < 5; i += 1) codes.push((await t.post(good)).status);
  assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  assert.equal(t.saved().length, 3);
  t.close();
});

test('rejects malformed and oversized JSON', async () => {
  const t = start();
  assert.equal((await t.post(null, '{bad json')).status, 400);
  assert.equal((await t.post(null, JSON.stringify({ message: 'x'.repeat(20000) }))).status, 413);
  t.close();
});

test('unknown API routes return JSON 404, unknown pages return the 404 page', async () => {
  const t = start();
  const api = await fetch(`${t.base}/api/nothing`);
  assert.equal(api.status, 404);
  assert.equal((await api.json()).ok, false);
  const page = await fetch(`${t.base}/no-such-page`);
  assert.equal(page.status, 404);
  assert.match(await page.text(), /This page does not exist/);
  t.close();
});
