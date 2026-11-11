import { Typography } from '@mui/material';

import ErrorBoundary from './ErrorBoundary';

import type { Meta, StoryObj } from '@storybook/react-vite';

function Crash(): never {
  throw new Error('Cannot read properties of undefined (reading "powerCurve")');
}

/**
 * Catches render errors in its subtree and shows an illustration, the error message and a
 * "Reload page" button (resets state and reloads the window).
 *
 * Used in `ProfilePage` around the profile sections.
 *
 * Key props: `children` only. Text comes from the core translator, because this is a class component.
 *
 * Do: wrap independent, failure-prone sections so the rest of the page survives.
 * Don't: use it for query errors — show `ErrorState` from `@/ui` for those.
 */
const meta = {
  title: 'Components/common/ErrorBoundary',
  component: ErrorBoundary,
  args: { children: <Typography>Treść sekcji renderuje się normalnie.</Typography> },
} satisfies Meta<typeof ErrorBoundary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No error: children render untouched. */
export const Default: Story = {};

/** A child throws during render → fallback with the error message. */
export const Fallback: Story = { args: { children: <Crash /> } };
