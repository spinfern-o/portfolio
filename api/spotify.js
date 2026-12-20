function displayTrack(item) {
  if (item?.type !== 'track' || item.is_local || typeof item.name !== 'string') return null;
  const artist = item.artists?.map(value => value.name).filter(value => typeof value === 'string').join(', ');
  const url = item.external_urls?.spotify;
  const image = item.album?.images?.[0]?.url;
  if (!artist || typeof url !== 'string' || typeof image !== 'string') return null;
  try {
    if (new URL(url).origin !== 'https://open.spotify.com' || new URL(image).origin !== 'https://i.scdn.co') return null;
  } catch { return null; }
  return { title: item.name, artist, url, image };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ status: 'unavailable' });
  }
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: clientSecret, SPOTIFY_REFRESH_TOKEN: refreshToken } = process.env;
  if (!clientId || !clientSecret || !refreshToken) return res.status(200).json({ status: 'unavailable' });
  try {
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
      signal: AbortSignal.timeout(4000),
    });
    if (!tokenResponse.ok) throw new Error('Spotify authorization unavailable');
    const { access_token: token } = await tokenResponse.json();
    if (typeof token !== 'string' || !token) throw new Error('Missing access token');
    const options = { headers: { Authorization: `Bearer ${token}` } };
    const playingResponse = await fetch('https://api.spotify.com/v1/me/player/currently-playing', { ...options, signal: AbortSignal.timeout(4000) });
    if (!playingResponse.ok) throw new Error('Spotify playback unavailable');
    const playing = playingResponse.status === 204 ? null : await playingResponse.json();
    let track = playing?.is_playing === true ? displayTrack(playing.item) : null;
    let status = 'playing';
    if (!track) {
      const recentResponse = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=10', { ...options, signal: AbortSignal.timeout(4000) });
      if (!recentResponse.ok) throw new Error('Spotify history unavailable');
      const recent = await recentResponse.json();
      if (!Array.isArray(recent.items)) throw new Error('Invalid Spotify history');
      track = recent.items.map(item => displayTrack(item.track)).find(Boolean);
      status = 'recent';
    }
    res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=60');
    return res.status(200).json(track ? { status, track } : { status: 'idle' });
  } catch {
    return res.status(200).json({ status: 'unavailable' });
  }
}
