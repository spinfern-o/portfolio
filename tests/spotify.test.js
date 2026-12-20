import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/spotify.js';

const track = {
  type: 'track', is_local: false, name: 'A Walk',
  artists: [{ name: 'Tycho' }],
  album: { images: [{ url: 'https://i.scdn.co/image/album' }] },
  external_urls: { spotify: 'https://open.spotify.com/track/123' },
};
const publicTrack = { title: 'A Walk', artist: 'Tycho', image: 'https://i.scdn.co/image/album', url: 'https://open.spotify.com/track/123' };

async function request(t, { current = { is_playing: true, item: track }, recent = { items: [{ track }] }, status = 200, configured = true, tokenStatus = 200, method = 'GET', reject = false } = {}) {
  const old = { ...process.env };
  for (const key of ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REFRESH_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) {
    if (configured) process.env[key] = 'private-test-value';
    else delete process.env[key];
  }
  if (configured) process.env.UPSTASH_REDIS_REST_URL = 'https://test.upstash.io';
  t.after(() => { process.env = old; });
  let stored;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (reject) throw new Error('private upstream detail');
    assert.ok(options.signal, 'upstream calls must have a timeout');
    if (String(url) === 'https://test.upstash.io') {
      const [command, , value, ...args] = JSON.parse(options.body);
      if (command === 'GET') return Response.json({ result: stored || null });
      if (command === 'SET') {
        if (!args.includes('NX')) stored = value;
        return Response.json({ result: 'OK' });
      }
      if (command === 'EVAL') return Response.json({ result: 1 });
      assert.fail('Unexpected private storage command');
    }
    if (String(url) === 'https://accounts.spotify.com/api/token') {
      assert.equal(options.method, 'POST');
      assert.equal(options.body.get('grant_type'), 'refresh_token');
      return Response.json({ access_token: 'private-access-token', expires_in: 3600 }, { status: tokenStatus });
    }
    assert.equal(options.headers.Authorization, 'Bearer private-access-token');
    if (String(url) === 'https://api.spotify.com/v1/me/player/currently-playing') {
      return status === 204 ? new Response(null, { status }) : Response.json(current, { status });
    }
    assert.equal(String(url), 'https://api.spotify.com/v1/me/player/recently-played?limit=10');
    return Response.json(recent);
  });
  const res = {
    headers: {}, code: 200,
    setHeader(key, value) { this.headers[key] = value; return this; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await handler({ method }, res);
  assert.doesNotMatch(JSON.stringify(res.body), /private|access_token|refresh_token|client_secret/);
  return res;
}

test('playing music exposes only public display fields and CDN caches briefly', async t => {
  const res = await request(t);
  assert.deepEqual(res.body, { status: 'playing', track: publicTrack });
  assert.match(res.headers['Vercel-CDN-Cache-Control'], /s-maxage=60/);
  assert.match(res.headers['Cache-Control'], /no-store/);
});

for (const [name, current, status] of [
  ['paused', { is_playing: false, item: track }, 200],
  ['no playback', null, 204],
  ['podcast', { is_playing: true, item: { type: 'episode' } }, 200],
  ['local file', { is_playing: true, item: { ...track, is_local: true } }, 200],
  ['missing artwork', { is_playing: true, item: { ...track, album: { images: [] } } }, 200],
]) test(`${name} falls back to recent music`, async t => {
  const res = await request(t, { current, status });
  assert.deepEqual(res.body, { status: 'recent', track: publicTrack });
});

test('empty recent history produces an honest idle state', async t => {
  const res = await request(t, { status: 204, recent: { items: [] } });
  assert.deepEqual(res.body, { status: 'idle' });
});

test('recent history skips unusable items', async t => {
  const res = await request(t, { status: 204, recent: { items: [{ track: null }, { track: { ...track, is_local: true } }, { track }] } });
  assert.deepEqual(res.body, { status: 'recent', track: publicTrack });
});

for (const [name, options] of [
  ['missing configuration', { configured: false }],
  ['expired credentials', { tokenStatus: 401 }],
  ['unauthorized playback', { status: 401 }],
  ['rate limited', { status: 429 }],
  ['Spotify failure', { status: 500 }],
  ['network failure', { reject: true }],
  ['malformed history', { status: 204, recent: {} }],
]) test(`${name} fails quietly without leaking credentials or caching errors`, async t => {
  const res = await request(t, options);
  assert.deepEqual(res.body, { status: 'unavailable' });
  assert.match(res.headers['Vercel-CDN-Cache-Control'], /no-store/);
});

test('unsafe Spotify metadata links cannot reach the page', async t => {
  const res = await request(t, { current: { is_playing: true, item: { ...track, external_urls: { spotify: 'javascript:alert(1)' } } }, recent: { items: [] } });
  assert.deepEqual(res.body, { status: 'idle' });
});

test('non-GET requests are rejected', async t => {
  const res = await request(t, { method: 'POST' });
  assert.equal(res.code, 405);
  assert.equal(res.headers.Allow, 'GET');
});
