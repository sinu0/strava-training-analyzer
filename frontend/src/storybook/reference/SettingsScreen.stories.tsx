import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { type SettingsTab } from '@/features/settings/settingsTabs';
import SettingsView from '@/features/settings/SettingsView';
import GeneralTab from '@/features/settings/tabs/GeneralTab';
import MaintenanceTab from '@/features/settings/tabs/MaintenanceTab';
import SyncTab from '@/features/settings/tabs/SyncTab';
import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings `/settings` in the real shell: the divided-list pattern (no mockup). `SettingsView` takes the active tab's
 * content as children; the tabs keep their own hooks, seeded by `settingsQueries()`.
 */
const meta = {
  title: 'Reference/Screens/Settings',
  parameters: { layout: 'fullscreen', route: '/settings', queryData: settingsQueries() },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const CONTENT: Partial<Record<SettingsTab, () => React.ReactElement>> = { general: GeneralTab, sync: SyncTab, maintenance: MaintenanceTab };

function Screen({ initial }: { initial: SettingsTab }) {
  const [tab, setTab] = useState<SettingsTab>(initial);
  const Content = CONTENT[tab];
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/settings" element={<SettingsView tab={tab} onTab={setTab}>{Content ? <Content /> : null}</SettingsView>} />
      </Route>
    </Routes>
  );
}

export const General: Story = { render: () => <Screen initial="general" /> };
export const Sync: Story = { render: () => <Screen initial="sync" /> };
export const Maintenance: Story = { render: () => <Screen initial="maintenance" /> };
export const Phone: Story = { render: () => <Screen initial="general" />, globals: { viewport: { value: 'mobile1' } } };
