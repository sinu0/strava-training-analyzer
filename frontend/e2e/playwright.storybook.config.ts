import { defineConfig } from '@playwright/test';

// Pixel regression of the Storybook catalogue. Run through `npm run test:visual` (builds the
// catalogue first, so the story list in storybook-static/index.json is current).
export default defineConfig({
  testDir: './visual',
  timeout: 60_000,
  expect: { timeout: 20_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  fullyParallel: true,
  use: { headless: true, baseURL: 'http://127.0.0.1:6007', viewport: { width: 1280, height: 800 } },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'npx vite preview --outDir storybook-static --host 127.0.0.1 --port 6007 --strictPort',
    url: 'http://127.0.0.1:6007/iframe.html',
    reuseExistingServer: false,
    timeout: 60_000,
    cwd: '..', // the frontend root, where storybook-static/ is
  },
});
