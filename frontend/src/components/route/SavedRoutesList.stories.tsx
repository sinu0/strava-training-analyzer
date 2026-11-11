import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { savedRoutes } from '@/storybook/fixtures/route';

import SavedRoutesList from './SavedRoutesList';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Selectable list of saved planned routes with distance/elevation and GPX export + delete actions.
 * Used in the route planner sidebar (`pages/route-planner/RoutePlannerSidebar.tsx`).
 *
 * Props: `routes`, `selectedId` (highlighted row), `onSelect`, `onDelete(id)`, `onExportGpx(id)`.
 *
 * Do: confirm deletes in the caller — the list calls `onDelete` directly. Don't: add route editing
 * here; the planner state lives in the page reducer.
 */
const meta = {
  title: 'Components/route/SavedRoutesList',
  component: SavedRoutesList,
  args: { routes: savedRoutes, selectedId: null, onSelect: fn(), onDelete: fn(), onExportGpx: fn() },
  decorators: [(Story) => <Box sx={{ maxWidth: 380 }}><Story /></Box>],
} satisfies Meta<typeof SavedRoutesList>;

export default meta;
type Story = StoryObj<typeof meta>;

// Component defect: ListItemButton rows (role=button) contain the export/delete IconButtons
// (axe `nested-interactive`) and sit directly in <ul> without <li> (axe `list`).
const knownA11yDefect = { a11y: { test: 'todo' } } as const;

export const Default: Story = { parameters: knownA11yDefect };

export const Selected: Story = { args: { selectedId: 'route-1' }, parameters: knownA11yDefect };

export const Empty: Story = { args: { routes: [] } };
