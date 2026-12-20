import { useSearchParams } from 'react-router-dom';

import SensorsTab from '@/features/sensors/SensorsTab';
import { DEFAULT_SETTINGS_TAB, parseSettingsTab, type SettingsTab } from '@/features/settings/settingsTabs';
import AiTab from '@/features/settings/tabs/AiTab';
import AthleteTab from '@/features/settings/tabs/AthleteTab';
import EquipmentTab from '@/features/settings/tabs/EquipmentTab';
import GeneralTab from '@/features/settings/tabs/GeneralTab';
import IntegrationsTab from '@/features/settings/tabs/IntegrationsTab';
import MaintenanceTab from '@/features/settings/tabs/MaintenanceTab';
import SyncTab from '@/features/settings/tabs/SyncTab';
import WeatherTab from '@/features/settings/tabs/WeatherTab';
import { Page } from '@/ui';

import SettingsView from './SettingsView';

import type { ComponentType } from 'react';

const TAB_CONTENT: Record<SettingsTab, ComponentType> = {
  general: GeneralTab,
  athlete: AthleteTab,
  integrations: IntegrationsTab,
  sync: SyncTab,
  ai: AiTab,
  weather: WeatherTab,
  equipment: EquipmentTab,
  sensors: SensorsTab,
  maintenance: MaintenanceTab,
};

/** Adapter of `/settings`: the `?tab=` param in, `SettingsView` with the active tab out. Only the active tab mounts, so its queries run on demand. */
export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = parseSettingsTab(params.get('tab'));
  const Content = TAB_CONTENT[tab];

  const changeTab = (next: SettingsTab) => {
    const updated = new URLSearchParams(params);
    if (next === DEFAULT_SETTINGS_TAB) updated.delete('tab'); else updated.set('tab', next);
    setParams(updated, { replace: true });
  };

  return (
    <Page maxWidth={1320}>
      <SettingsView tab={tab} onTab={changeTab}><Content /></SettingsView>
    </Page>
  );
}
