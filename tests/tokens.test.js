import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAccessToken, saveRefreshToken } from '../lib/spotify-tokens.js';

function setup(t, { locked = false, failWrite = false } = {}) {
  const old = { ...process.env };
  Object.assign(process.env, { SPOTIFY_CLIENT_ID: 'test-client', SPOTIFY_CLIENT_SECRET: 'secret', SPOTIFY_REFRESH_TOKEN: 'initial-refresh', UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'store-secret' });
  t.after(() => { process.env = old; });
  const records = new Map();
  let validRefresh = 'initial-refresh';
  let refreshes = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(options.signal);
    if (String(url) === 'https://test.upstash.io') {
      assert.equal(options.headers.Authorization, 'Bearer store-secret');
      const [command, key, value, ...args] = JSON.parse(options.body);
      if (command === 'GET') return Response.json({ result: records.get(key) || null });
      if (command === 'SET' && args.includes('NX')) return Response.json({ result: locked ? null : 'OK' });
      if (command === 'SET') {
        if (failWrite) return Response.json({ error: 'store unavailable' }, { status: 500 });
        records.set(key, value);
        return Response.json({ result: 'OK' });
      }
      if (command === 'EVAL') return Response.json({ result: 1 });
      assert.fail('Unexpected Redis command');
    }
    assert.equal(String(url), 'https://accounts.spotify.com/api/token');
    assert.equal(options.body.get('refresh_token'), validRefresh, 'previous refresh token has been invalidated');
    refreshes++;
    validRefresh = `replacement-${refreshes}`;
    return Response.json({ access_token: `access-${refreshes}`, refresh_token: validRefresh, expires_in: 3600 });
  });
  return { records, refreshes: () => refreshes };
}

test('consecutive refreshes durably use the rotated token and reuse unexpired access tokens', async t => {
  const store = setup(t);
  t.mock.timers.enable({ apis: ['Date'], now: 100_000 });
  assert.equal(await getAccessToken(AbortSignal.timeout(12_000)), 'access-1');
  assert.equal(await getAccessToken(AbortSignal.timeout(12_000)), 'access-1');
  assert.equal(store.refreshes(), 1);
  t.mock.timers.tick(3600_000);
  assert.equal(await getAccessToken(AbortSignal.timeout(12_000)), 'access-2');
  assert.equal(store.refreshes(), 2);
  assert.match([...store.records.values()].join(''), /replacement-2/);
});

test('a held refresh lock prevents a second Spotify token exchange', async t => {
  const store = setup(t, { locked: true });
  await assert.rejects(getAccessToken(AbortSignal.timeout(12_000)));
  assert.equal(store.refreshes(), 0);
});

test('failed durable writes never return an access token as if rotation succeeded', async t => {
  setup(t, { failWrite: true });
  await assert.rejects(getAccessToken(AbortSignal.timeout(12_000)));
});

test('reconnecting replaces the stored refresh token and invalidates the old access cache', async t => {
  const store = setup(t);
  await getAccessToken(AbortSignal.timeout(12_000));
  await saveRefreshToken('new-connection', AbortSignal.timeout(12_000));
  const data = JSON.parse([...store.records.values()][0]);
  assert.deepEqual(data, { refreshToken: 'new-connection' });
});

test('missing or untrusted Redis configuration fails before any request', async t => {
  const old = { ...process.env };
  t.after(() => { process.env = old; });
  process.env.UPSTASH_REDIS_REST_URL = 'http://127.0.0.1:1234';
  t.mock.method(globalThis, 'fetch', () => assert.fail('Untrusted store must not be contacted'));
  await assert.rejects(getAccessToken(AbortSignal.timeout(12_000)));
});
