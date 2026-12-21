import { defineConfig } from '@playwright/test';

/** E2E_PORT=5189 when another project already holds Vite's 5173. */
const port = process.env.E2E_PORT ?? '5173';

export default defineConfig({
  testDir: './tests',
  // Vite compiles lazy feature chunks on their first visit. Give a cold local
  // run enough time without weakening per-action timeouts.
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  use: {
    headless: true,
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1280, height: 800 },
    actionTimeout: 10000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 60000,
    cwd: '.',
  },
});
