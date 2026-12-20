import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPreviewServer } from '../scripts/dev.mjs';
import { connectSpotify } from '../scripts/spotify-connect.mjs';
import { setImmediate } from 'node:timers/promises';

test('preview serves only public assets and the safe Spotify endpoint', async t => {
  const old = { ...process.env };
  delete process.env.SPOTIFY_CLIENT_ID;
  t.after(() => { process.env = old; });
  const server = createPreviewServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<title>Ziheng Wang/);
  const font = await fetch(`${base}/fonts/instrument-serif-latin.woff2`);
  assert.equal(font.status, 200);
  assert.equal(font.headers.get('content-type'), 'font/woff2');
  assert.deepEqual(await (await fetch(`${base}/api/spotify`)).json(), { status: 'unavailable' });
  for (const path of ['/.env.local', '/docs/superpowers/specs/2026-12-20-personal-website-design.md', '/%2e%2e%2fpackage.json', '/%00', '/fonts/']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
  assert.equal((await fetch(base, { method: 'POST' })).status, 405);
  assert.equal((await fetch(base + '/api/spotify', { method: 'POST' })).status, 405);
});

test('accepting a valid OAuth callback ends the consent deadline before token exchange', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'portfolio-oauth-deadline-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const old = { ...process.env };
  process.env.SPOTIFY_CLIENT_ID = 'test-client';
  process.env.SPOTIFY_CLIENT_SECRET = 'test-secret';
  process.env.UPSTASH_REDIS_REST_URL = 'https://test.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-store-token';
  t.after(() => { process.env = old; });
  let publish;
  const authorization = new Promise(resolve => { publish = resolve; });
  t.mock.method(console, 'log', value => {
    if (String(value).startsWith('https://accounts.spotify.com/authorize?')) publish(new URL(value));
  });
  const originalFetch = globalThis.fetch;
  let completeExchange;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).startsWith('http://127.0.0.1:')) return originalFetch(url, options);
    if (String(url) === 'https://test.upstash.io') return Response.json({ result: JSON.parse(options.body)[0] === 'EVAL' ? 1 : 'OK' });
    await new Promise(resolve => { completeExchange = resolve; });
    return Response.json({ refresh_token: 'test-refresh' });
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const result = connectSpotify(join(dir, '.env.local')).then(() => null, error => error);
  const authURL = await authorization;
  t.mock.timers.tick(179_000);
  const callback = new URL('http://127.0.0.1:8888/callback');
  callback.search = new URLSearchParams({ code: 'valid-code', state: authURL.searchParams.get('state') });
  const response = fetch(callback);
  while (!completeExchange) await setImmediate();
  t.mock.timers.tick(2000);
  completeExchange();
  assert.equal((await response).status, 200);
  assert.equal(await result, null);
});

for (const succeeds of [false, true]) test(`OAuth validates state and ${succeeds ? 'saves tokens privately while preserving other configuration' : 'preserves existing credentials if exchange fails'}`, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'portfolio-oauth-'));
  const envPath = join(dir, '.env.local');
  const existing = 'OTHER_SETTING=keep-me\nSPOTIFY_REFRESH_TOKEN=old-token\n';
  await writeFile(envPath, existing);
  t.after(() => rm(dir, { recursive: true, force: true }));
  const old = { ...process.env };
  process.env.SPOTIFY_CLIENT_ID = 'test-client';
  process.env.SPOTIFY_CLIENT_SECRET = 'test-secret';
  process.env.UPSTASH_REDIS_REST_URL = 'https://test.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-store-token';
  t.after(() => { process.env = old; });
  const originalFetch = globalThis.fetch;
  let exchangeCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).startsWith('http://127.0.0.1:')) return originalFetch(url, options);
    if (String(url) === 'https://test.upstash.io') return Response.json({ result: JSON.parse(options.body)[0] === 'EVAL' ? 1 : 'OK' });
    exchangeCalls++;
    assert.equal(String(url), 'https://accounts.spotify.com/api/token');
    assert.equal(options.body.get('redirect_uri'), 'http://127.0.0.1:8888/callback');
    assert.ok(options.signal);
    return Response.json(succeeds ? { refresh_token: 'new-refresh-token' } : { error: 'private-error' }, { status: succeeds ? 200 : 400 });
  });
  let publish;
  const authorization = new Promise(resolve => { publish = resolve; });
  const logs = [];
  t.mock.method(console, 'log', value => {
    logs.push(String(value));
    if (String(value).startsWith('https://accounts.spotify.com/authorize?')) publish(new URL(value));
  });
  const result = connectSpotify(envPath).then(() => null, error => error);
  const authURL = await authorization;
  assert.equal(authURL.searchParams.get('scope'), 'user-read-currently-playing user-read-recently-played');
  const wrong = await fetch('http://127.0.0.1:8888/callback?code=bad&state=wrong');
  assert.equal(wrong.status, 400);
  assert.equal(exchangeCalls, 0);
  assert.equal(await readFile(envPath, 'utf8'), existing);
  const callback = new URL('http://127.0.0.1:8888/callback');
  callback.searchParams.set('code', 'test-code');
  callback.searchParams.set('state', authURL.searchParams.get('state'));
  const response = await fetch(callback);
  const error = await result;
  if (succeeds) {
    assert.equal(response.status, 200);
    assert.equal(error, null);
    const saved = await readFile(envPath, 'utf8');
    assert.match(saved, /OTHER_SETTING=keep-me/);
    assert.match(saved, /SPOTIFY_REFRESH_TOKEN="new-refresh-token"/);
    assert.doesNotMatch(saved, /old-token/);
    assert.equal((await stat(envPath)).mode & 0o777, 0o600);
  } else {
    assert.equal(response.status, 502);
    assert.ok(error instanceof Error);
    assert.equal(await readFile(envPath, 'utf8'), existing);
  }
  assert.doesNotMatch(logs.join('\n'), /new-refresh-token|test-secret|private-error/);
});
