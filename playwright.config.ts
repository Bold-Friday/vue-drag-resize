import { defineConfig } from '@playwright/test';

/** Checks in the Chrome that is installed on this computer. No browsers are downloaded. */
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  reporter: 'list',
  use: { channel: 'chrome', baseURL: 'http://localhost:5199', viewport: { width: 1240, height: 1300 } },
  webServer: { command: 'npx vite playground --port 5199 --strictPort', url: 'http://localhost:5199' },
});
