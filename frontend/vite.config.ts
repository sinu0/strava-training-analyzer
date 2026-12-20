import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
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
      treeshake: { moduleSideEffects: (id) => !/[\\/]src[\\/]ui[\\/](StreamChart|CompareChart|PmcChart)\.tsx$/.test(id) },
      output: {
        codeSplitting: {
          groups: [
            // the @/ui chart parts travel with recharts, so the shared ui chunk (loaded at start) stays free of it
            {
              name: 'charts',
              test: /[\\/](node_modules[\\/](recharts|victory-vendor|d3-[^\\/]+|decimal\.js-light|es-toolkit)[\\/]|src[\\/]ui[\\/]((StreamChart|CompareChart|PmcChart)\.tsx|streamSample\.ts)$)/,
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
