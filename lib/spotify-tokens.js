import { randomUUID } from 'node:crypto';

const tokenKey = () => `portfolio:spotify:${process.env.SPOTIFY_CLIENT_ID}:tokens`;

export async function redis(command, signal) {
  const { UPSTASH_REDIS_REST_URL: endpoint, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  const url = new URL(endpoint);
  if (!token || url.protocol !== 'https:' || !url.hostname.endsWith('.upstash.io') || url.port || url.username || url.password || url.search || url.pathname !== '/') throw new Error('Private token store is not configured.');
  const response = await fetch(url.origin, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Private token store unavailable.');
  const data = await response.json();
  if (data.error || !Object.hasOwn(data, 'result')) throw new Error('Private token store unavailable.');
  return data.result;
}

async function withRefreshLock(action, signal) {
  const lockKey = `${tokenKey()}:lock`;
  const owner = randomUUID();
  if (await redis(['SET', lockKey, owner, 'NX', 'PX', 15000], signal) !== 'OK') throw new Error('Spotify refresh is already in progress.');
  try { return await action(); }
  finally {
    await redis(['EVAL', 'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end', 1, lockKey, owner], signal);
  }
}

export async function saveRefreshToken(refreshToken, signal) {
  if (typeof refreshToken !== 'string' || !refreshToken) throw new Error('Missing refresh token.');
  await withRefreshLock(async () => {
    if (await redis(['SET', tokenKey(), JSON.stringify({ refreshToken })], signal) !== 'OK') throw new Error('Could not save Spotify connection.');
  }, signal);
}

export async function getAccessToken(signal) {
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: clientSecret, SPOTIFY_REFRESH_TOKEN: seed } = process.env;
  if (!clientId || !clientSecret) throw new Error('Spotify is not configured.');
  const read = async () => {
    const value = await redis(['GET', tokenKey()], signal);
    return value ? JSON.parse(value) : {};
  };
  const valid = tokens => typeof tokens.accessToken === 'string' && Number.isFinite(tokens.expiresAt) && tokens.expiresAt > Date.now() + 30_000;
  const cached = await read();
  if (valid(cached)) return cached.accessToken;
  return withRefreshLock(async () => {
    const current = await read();
    if (valid(current)) return current.accessToken;
    const refreshToken = current.refreshToken || seed;
    if (typeof refreshToken !== 'string' || !refreshToken) throw new Error('Connect Spotify first.');
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
    });
    if (!response.ok) throw new Error('Spotify authorization unavailable.');
    const token = await response.json();
    if (typeof token.access_token !== 'string' || !token.access_token || !Number.isFinite(token.expires_in) || token.expires_in <= 30 || (token.refresh_token !== undefined && (typeof token.refresh_token !== 'string' || !token.refresh_token))) throw new Error('Invalid Spotify token response.');
    const updated = { accessToken: token.access_token, refreshToken: token.refresh_token || refreshToken, expiresAt: Date.now() + token.expires_in * 1000 };
    if (await redis(['SET', tokenKey(), JSON.stringify(updated)], signal) !== 'OK') throw new Error('Could not persist Spotify tokens.');
    return updated.accessToken;
  }, signal);
}
