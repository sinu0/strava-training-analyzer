import { Typography } from '@mui/material';
import { expect, fn, userEvent } from 'storybook/test';

import { uiPreferences } from '@/storybook/fixtures/settings';
import { Surface } from '@/ui';

import EditableDashboard, { getWidgetLabel } from './EditableDashboard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The Today dashboard grid (12 columns from `lg`, widget `span` 1–12) with an edit mode: drag to
 * reorder (dnd-kit, pointer and keyboard), resize, rename, remove, add widgets and restore the
 * default layout. Edits stay in a draft until "Save layout"; a 409 from `onSave` shows a conflict alert.
 *
 * Used by `features/today/TodayPage.tsx`, which renders the real widgets through `renderWidget`.
 *
 * Key props: `preferences` (layout + revision + warnings), `onSave`, `renderWidget(widget)`,
 * `saving`, `toolbarStart`.
 *
 * Do: add a widget type in `types/uiPreferences.ts` + messages + `renderWidget`. Don't: store layout
 * locally — it is a backend-saved preference with optimistic revision checking.
 */
const meta = {
  title: 'Components/dashboard/EditableDashboard',
  component: EditableDashboard,
  args: {
    preferences: uiPreferences,
    saving: false,
    onSave: fn(),
    toolbarStart: <Typography variant="h5">Dziś</Typography>,
    renderWidget: (widget) => (
      <Surface sx={{ minHeight: 120 }}>
        <Typography variant="subtitle2">{widget.settings.title ?? getWidgetLabel(widget.type)}</Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>span {widget.span}</Typography>
      </Surface>
    ),
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof EditableDashboard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Edit mode: per-widget toolbar (drag, resize, configure, remove) and layout actions. */
export const Editing: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Edytuj układ|Edit layout/ }));
    await expect(canvas.getByRole('button', { name: /Zapisz układ|Save layout/ })).toBeInTheDocument();
  },
};

/** No widgets: dashed empty state with "add widget". */
export const Empty: Story = {
  args: { preferences: { ...uiPreferences, dashboard: { widgets: [] } } },
};

/** Preferences were repaired on load: warnings show as an info alert. */
export const WithWarnings: Story = {
  args: { preferences: { ...uiPreferences, warnings: ['Przywrócono domyślny układ pulpitu.'] } },
};
