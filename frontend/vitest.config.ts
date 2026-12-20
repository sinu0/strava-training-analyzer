import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Deep MUI imports (one file per icon), leaflet and every runtime package imported anywhere in src. Vite cannot know them before a
 * story imports them and reloads the browser mid-run when it finds one; listing them up front keeps the
 * story run stable on a cold cache (CI).
 */
function lateDiscoveredDeps(): string[] {
  const found = new Set<string>(['leaflet']);
  for (const entry of readdirSync(path.join(dirname, 'src'), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
    const source = readFileSync(path.join(entry.parentPath, entry.name), 'utf8');
    for (const match of source.matchAll(/from '(@mui\/(?:icons-material|material)\/[\w/]+)'/g)) found.add(match[1]!);
    // every other runtime package import (type-only imports have nothing to pre-bundle)
    for (const match of source.matchAll(/^import (?!type )[^'\n]*from '((?:@[\w.-]+\/)?[\w.-]+)(?:\/[^']*)?'/gm)) {
      const name = match[1]!;
      if (!name.startsWith('@/') && !name.startsWith('.') && !/^(vitest|storybook|@testing-library)/.test(name) && !entry.name.includes('.test.')) found.add(name);
    }
  }
  return [...found].sort();
}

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
          maxWorkers: 4,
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
