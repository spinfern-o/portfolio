import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  use: { baseURL: 'http://127.0.0.1:4174', reducedMotion: 'reduce', channel: 'chrome' },
  webServer: {
    command: 'node scripts/dev.mjs',
    url: 'http://127.0.0.1:4174',
    env: { PORT: '4174' },
    reuseExistingServer: false,
  },
});
