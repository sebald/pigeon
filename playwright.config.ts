import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT ?? 1430);
// SERVER_RUNS=yes: several runs share one server.

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    // The installed Chrome, so nothing has to be downloaded.
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: `pnpm vite --port ${port}`,
    port,
    reuseExistingServer: process.env.SERVER_RUNS === 'yes',
  },
});
