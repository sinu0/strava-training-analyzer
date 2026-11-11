import NotFoundPage from './NotFoundPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Friendly 404 for any unknown route (`*` in `App.tsx`): illustration, title, description and a
 * button back to Today.
 *
 * Data: none. Built from plain MUI `Box`, `Typography`, `Button` and `/illustrations/error-404.png`.
 *
 * Do: keep it calm and route back to `/`. Don't: show technical details of the missing path.
 */
const meta = {
  title: 'Screens/NotFoundPage',
  component: NotFoundPage,
  parameters: { layout: 'fullscreen', route: '/does-not-exist' },
} satisfies Meta<typeof NotFoundPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
