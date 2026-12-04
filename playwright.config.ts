import { defineConfig, devices } from '@playwright/test';

// ARCHITECTURE §11: each session uses its own port (SPADE_PORT, default 5190), so
// `reuseExistingServer` never attaches to another session's server.
const port = Number(process.env['SPADE_PORT']) || 5190;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'artifacts/playwright',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    // The installed Microsoft Edge: no browser download needed.
    channel: 'msedge',
    baseURL,
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
