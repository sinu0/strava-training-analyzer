import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import MaintenanceTab from './MaintenanceTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Maintenance: rebuild the heatmap and FTP history, recalculate all training effects. Action-only (no queries).
 *
 * Data: mutations `useRebuildHeatmap`, `useRebuildFtpHistory`, `useRecalculateAllTrainingEffects` (`features/settings/useSync`).
 * Built from `@/ui` `Panel`; `features/settings/admin/TrainingEffectsSection`.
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
