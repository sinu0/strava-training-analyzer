import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// the @/ui chart parts: they travel with recharts in the lazy charts chunk
const CHART_PARTS = /src[\\/]ui[\\/]((StreamChart|CompareChart|PmcChart|TrendChart|ElevationProfile)\.tsx|streamSample\.ts)$/;

const dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Deep MUI imports (one file per icon), leaflet and every runtime package imported anywhere in src. Vite cannot know them before a
 * story imports them and reloads the browser mid-run when it finds one; listing them up front keeps the
 * story run stable on a cold cache (CI).
 */
export function lateDiscoveredDeps(): string[] {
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
  plugins: [react()],
  // the dev server (and e2e) would otherwise reload mid-session when a lazy route imports a new dependency
  optimizeDeps: { include: lateDiscoveredDeps() },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        proxyTimeout: 300_000,
        timeout: 300_000,
      },
    },
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  build: {
    rolldownOptions: {
      // the @/ui barrel re-exports the chart parts; without this it keeps a side-effect import of the
      // charts chunk, which imports ui back — a cycle that runs recharts before ui is set (blank page)
      treeshake: { moduleSideEffects: (id) => !CHART_PARTS.test(id) },
      output: {
        codeSplitting: {
          groups: [
            // the @/ui chart parts travel with recharts, so the shared ui chunk (loaded at start) stays free of it
            {
              name: 'charts',
              test: new RegExp(String.raw`[\\/](node_modules[\\/](recharts|victory-vendor|d3-[^\\/]+|decimal\.js-light|es-toolkit)[\\/]|${CHART_PARTS.source})`),
              includeDependenciesRecursively: false,
            },
            {
              name: 'app-theme',
              test: /[\\/]src[\\/]theme[\\/](?!fonts\.)/, // fonts.ts only pulls CSS into the entry; grouped, it made a cycle
              includeDependenciesRecursively: false,
            },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
  },
});
