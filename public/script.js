const listening = document.querySelector('#listening');
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

function safeURL(value, origin) {
  try { return typeof value === 'string' && new URL(value).origin === origin; }
  catch { return false; }
}

let previousListening;
function renderListening(data) {
  const signature = JSON.stringify(data);
  if (signature === previousListening) return;
  previousListening = signature;
  listening.replaceChildren();
  const track = data?.track;
  const valid = ['playing', 'recent'].includes(data?.status) && track &&
    typeof track.title === 'string' && typeof track.artist === 'string' &&
    safeURL(track.url, 'https://open.spotify.com') && safeURL(track.image, 'https://i.scdn.co');
  if (!valid) {
    const message = document.createElement('p');
    message.className = 'listening-empty';
    message.textContent = data?.status === 'idle' ? 'Not listening right now.' : 'Listening activity unavailable.';
    listening.append(message);
    return;
  }
  const row = document.createElement('div');
  row.className = 'listening-track';
  const cover = document.createElement('img');
  cover.src = track.image;
  cover.alt = '';
  cover.width = cover.height = 62;
  const info = document.createElement('div');
  info.className = 'track-info';
  const state = document.createElement('p');
  state.className = 'track-state';
  state.textContent = data.status === 'playing' ? 'Now playing' : 'Last played';
  const link = document.createElement('a');
  link.className = 'track-link';
  link.href = track.url;
  link.textContent = track.title;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', `${track.title} on Spotify (opens in a new tab)`);
  const artist = document.createElement('p');
  artist.className = 'track-artist';
  artist.textContent = track.artist;
  info.append(state, link, artist);
  row.append(cover, info);
  listening.append(row);
}

if (listening) {
  let timer;
  let loading = false;
  async function updateListening() {
    clearTimeout(timer);
    if (loading || document.visibilityState !== 'visible') return;
    loading = true;
    try {
      const response = await fetch('/api/spotify', { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
      if (!response.ok) throw new Error('Listening unavailable');
      renderListening(await response.json());
    } catch { renderListening({ status: 'unavailable' }); }
    finally {
      loading = false;
      if (document.visibilityState === 'visible') timer = setTimeout(updateListening, 60_000);
    }
  }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (document.visibilityState === 'visible') updateListening();
  });
  updateListening();
}
