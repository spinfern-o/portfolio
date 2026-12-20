import { test, expect } from '@playwright/test';

const music = { status: 'playing', track: { title: 'A Walk', artist: 'Tycho', url: 'https://open.spotify.com/track/123', image: 'https://i.scdn.co/image/album' } };

test.beforeEach(async ({ page }) => {
  await page.route('**/api/spotify', route => route.fulfill({ json: { status: 'unavailable' } }));
});

test('personal overview, selected work, and real contact links are accessible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ziheng');
  await expect(page.getByRole('main')).toContainText('1500');
  await expect(page.getByRole('main')).toContainText('Top 200');
  await expect(page.locator('#work').getByRole('link', { name: /Partcite/ })).toHaveAttribute('href', 'https://getpartcite.vercel.app');
  await expect(page.locator('#work').getByRole('link', { name: /FinDash/ })).toHaveAttribute('href', 'https://findash.tech');
  await expect(page.getByRole('link', { name: /larrywzh@umich.edu/ })).toHaveAttribute('href', 'mailto:larrywzh@umich.edu');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

for (const width of [1440, 1024, 768, 390, 320]) test(`readable layout without horizontal overflow at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.check('16px "Familjen Grotesk"'))).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('italic 17px "Instrument Serif"'))).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  if ([1440, 390].includes(width)) await page.screenshot({ path: `/private/tmp/ziheng-website-${width}.png`, fullPage: true });
});

test('the reference-style columns scroll by keyboard on a narrow screen without moving the page sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const columns = page.getByRole('region', { name: 'Building, projects, and experience' });
  await columns.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => columns.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('system dark mode keeps the same content and readable foreground', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ziheng Wang');
  expect(await page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return style.color !== style.backgroundColor && getComputedStyle(document.documentElement).colorScheme === 'dark';
  })).toBe(true);
  await page.screenshot({ path: '/private/tmp/ziheng-website-dark.png', fullPage: true });
});

test('music transitions clear old artwork and links and render titles as plain text', async ({ page }) => {
  await page.clock.install();
  let payload = { ...music, track: { ...music.track, title: '<b>A Walk</b>' } };
  await page.route('**/api/spotify', route => route.fulfill({ json: payload }));
  await page.goto('/');
  const widget = page.getByTestId('listening');
  await expect(widget).toContainText('Now playing');
  await expect(widget).toContainText('<b>A Walk</b>');
  await expect(widget.locator('b')).toHaveCount(0);
  await expect(widget.getByRole('link', { name: /A Walk/ })).toHaveAttribute('href', music.track.url);
  payload = { ...music, status: 'recent' };
  await page.clock.runFor(60_000);
  await expect(widget).toContainText('Last played');
  payload = { status: 'idle' };
  await page.clock.runFor(60_000);
  await expect(widget).toContainText('Not listening right now');
  await expect(widget.locator('a')).toHaveCount(0);
  await expect(widget.locator('img')).toHaveCount(0);
  payload = { status: 'unavailable' };
  await page.clock.runFor(60_000);
  await expect(widget).toContainText('Listening activity unavailable');
});

test('unsafe music URLs and request failures never create unsafe or stale links', async ({ page }) => {
  await page.clock.install();
  await page.route('**/api/spotify', route => route.fulfill({ json: { ...music, track: { ...music.track, url: 'javascript:alert(1)', image: 'https://evil.example/a.png' } } }));
  await page.goto('/');
  const widget = page.getByTestId('listening');
  await expect(widget).toContainText('Listening activity unavailable');
  await expect(widget.locator('a, img')).toHaveCount(0);
  await page.route('**/api/spotify', route => route.abort());
  await page.clock.runFor(60_000);
  await expect(widget).toContainText('Listening activity unavailable');
});

test('hidden tabs stop polling and resume with a single request', async ({ page }) => {
  await page.clock.install();
  let requests = 0;
  await page.route('**/api/spotify', route => { requests++; return route.fulfill({ json: music }); });
  await page.goto('/');
  await expect(page.getByTestId('listening')).toContainText('Now playing');
  const initial = requests;
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(180_000);
  expect(requests).toBe(initial);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => requests).toBe(initial + 1);
  await page.clock.runFor(60_000);
  await expect.poll(() => requests).toBe(initial + 2);
});

test('visibility changes do not overlap a pending Spotify request', async ({ page }) => {
  await page.clock.install();
  let requests = 0;
  let finish;
  await page.route('**/api/spotify', async route => {
    requests++;
    await new Promise(resolve => { finish = resolve; });
    await route.fulfill({ json: music });
  });
  await page.goto('/');
  await expect.poll(() => requests).toBe(1);
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible', 'hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  await page.clock.runFor(1000);
  expect(requests).toBe(1);
  finish();
  await expect(page.getByTestId('listening')).toContainText('Now playing');
});

test('refreshing the same track preserves keyboard focus', async ({ page }) => {
  await page.clock.install();
  await page.route('**/api/spotify', route => route.fulfill({ json: music }));
  await page.goto('/');
  const song = page.getByTestId('listening').getByRole('link');
  await song.focus();
  await expect(song).toBeFocused();
  await page.clock.runFor(60_000);
  await expect(song).toBeFocused();
});
