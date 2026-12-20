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
      output: {
        codeSplitting: {
          groups: [
            // the @/ui chart parts travel with recharts, so the shared ui chunk (loaded at start) stays free of it
            {
              name: 'charts',
              test: /[\\/](node_modules[\\/](recharts|victory-vendor|d3-[^\\/]+|decimal\.js-light|es-toolkit)[\\/]|src[\\/]ui[\\/](StreamChart|CompareChart|PmcChart|TrendChart)\.tsx$)/,
              includeDependenciesRecursively: false,
            },
            {
              name: 'app-theme',
              test: /[\\/]src[\\/]theme[\\/]/,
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
