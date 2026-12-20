import { defineConfig } from '@playwright/test';

import base from './playwright.config';

// The same mocked flows against the production build: dev mode has no chunks, so a broken chunk
// graph (a blank page in production) only shows up here.
export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: 'http://localhost:4173' },
  webServer: { ...base.webServer, command: 'npx vite build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', timeout: 240_000, cwd: '..' },
});
