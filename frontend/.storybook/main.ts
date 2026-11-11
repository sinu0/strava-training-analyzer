import type { StorybookConfig } from '@storybook/react-vite';

// Component catalogue: stories live next to their component (`X.stories.tsx`), docs pages in `src/storybook/*.mdx`.
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  // Redesign mockups stay in docs/ so they never ship in the app bundle.
  staticDirs: ['../public', { from: '../../docs/design/redesign', to: '/redesign' }],
  core: { disableTelemetry: true },
};

export default config;
