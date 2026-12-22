import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

import { lateDiscoveredDeps } from './vite.config';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'jsdom',
          globals: true,
          exclude: ['**/e2e/**', 'node_modules'],
          // 4 on small CI machines; more only where the cores (and the memory that comes with them) are there
          maxWorkers: Math.min(10, Math.max(4, Math.floor(availableParallelism() / 2))),
          setupFiles: ['./test/setup.ts'],
          testTimeout: 15_000,
        },
      },
      {
        // every Storybook story runs as a browser test: it must render and pass the a11y check
        extends: true,
        plugins: [storybookTest({ configDir: path.join(dirname, '.storybook') })],
        optimizeDeps: { include: lateDiscoveredDeps() },
        test: {
          name: 'storybook',
          browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] },
        },
      },
    ],
  },
});
