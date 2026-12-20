import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import MaintenanceTab from './MaintenanceTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Maintenance: rebuild the heatmap and FTP history (recalculation is a job on the Sync tab). Action-only (no queries).
 *
 * Data: mutations `useRebuildHeatmap`, `useRebuildFtpHistory` (`features/settings/useSync`).
 * Built from `@/ui` `StatusList`.
 *
 * Do: show a pending spinner per action. Don't: chain rebuilds automatically.
 */
const meta = {
  title: 'Features/settings/MaintenanceTab',
  component: MaintenanceTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof MaintenanceTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
