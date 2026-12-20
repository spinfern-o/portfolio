import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { saveRefreshToken } from '../lib/spotify-tokens.js';

const redirectURI = 'http://127.0.0.1:8888/callback';

export async function connectSpotify(envFile = resolve('.env.local')) {
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: clientSecret } = process.env;
  if (!clientId || !clientSecret) throw new Error('Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to .env.local first.');
  const state = randomBytes(32).toString('hex');
  const authorization = new URL('https://accounts.spotify.com/authorize');
  authorization.search = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirectURI, state, scope: 'user-read-currently-playing user-read-recently-played' });

  await new Promise((resolveConnection, rejectConnection) => {
    let exchanging = false;
    const server = createServer(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      const url = new URL(req.url, redirectURI);
      if (req.headers.host !== '127.0.0.1:8888' || url.pathname !== '/callback') {
        res.writeHead(404); return res.end('Not found');
      }
      if (req.method !== 'GET' || url.searchParams.get('state') !== state || exchanging) {
        res.writeHead(400); return res.end('Invalid callback. Use the authorization link printed in your terminal.');
      }
      const code = url.searchParams.get('code');
      if (!code || url.searchParams.has('error')) {
        res.writeHead(400); res.end('Authorization was not completed. You can close this tab.');
        finish(new Error('Spotify authorization was not completed.'));
        return;
      }
      exchanging = true;
      clearTimeout(timer);
      try {
        const response = await fetch('https://accounts.spotify.com/api/token', {
          method: 'POST',
          headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectURI }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error('Token exchange failed.');
        const { refresh_token: refreshToken } = await response.json();
        if (typeof refreshToken !== 'string' || !refreshToken || /[\r\n]/.test(refreshToken)) throw new Error('Missing refresh token.');
        await saveRefreshToken(refreshToken, AbortSignal.timeout(12_000));
        let existing = '';
        try { existing = await readFile(envFile, 'utf8'); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
        const retained = existing.split(/\r?\n/).filter(line => !/^\s*(?:export\s+)?SPOTIFY_(CLIENT_ID|CLIENT_SECRET|REFRESH_TOKEN)\s*=/.test(line)).join('\n').trimEnd();
        const values = { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: clientSecret, SPOTIFY_REFRESH_TOKEN: refreshToken };
        const contents = `${retained}${retained ? '\n' : ''}${Object.entries(values).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join('\n')}\n`;
        const temporary = `${envFile}.${randomBytes(8).toString('hex')}.tmp`;
        try {
          await writeFile(temporary, contents, { mode: 0o600, flag: 'wx' });
          await rename(temporary, envFile);
        } finally { await rm(temporary, { force: true }); }
        res.end('Spotify connected. You can close this tab and return to your terminal.');
        console.log('Saved Spotify credentials privately to .env.local. Restart your preview server.');
        finish();
      } catch {
        res.writeHead(502); res.end('Connection failed. Your existing configuration was preserved. Retry from the terminal.');
        finish(new Error('Could not connect Spotify. Existing configuration was preserved.'));
      }
    });
    const timer = setTimeout(() => finish(new Error('Spotify authorization timed out. Run the command again.')), 180_000);
    function finish(error) {
      clearTimeout(timer);
      server.close();
      if (error) rejectConnection(error);
      else resolveConnection();
    }
    server.on('error', () => finish(new Error('Could not start callback listener on 127.0.0.1:8888. Check whether the port is in use.')));
    server.listen(8888, '127.0.0.1', () => {
      console.log('Open this link in your browser and authorize your own Spotify account:');
      console.log(authorization.href);
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  connectSpotify().catch(error => { console.error(error.message); process.exitCode = 1; });
}
