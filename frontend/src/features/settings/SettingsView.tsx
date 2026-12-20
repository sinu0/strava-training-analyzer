import { Box, Typography } from '@mui/material';

import { PageHeader, Panel, SectionNav, sectionPanelProps } from '@/ui';

import { settingsMessages } from './messages';
import { SETTINGS_TAB_ICONS, SETTINGS_TABS, type SettingsTab } from './settingsTabs';

import type { ReactNode } from 'react';

export const SETTINGS_ID_PREFIX = 'settings';

export interface SettingsViewProps {
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  /** The active tab's content (only it mounts). */
  children: ReactNode;
}

/** Settings `/settings?tab=` as a divided list: the section list in a panel beside the active section. Props only. */
export default function SettingsView({ tab, onTab, children }: SettingsViewProps) {
  const t = settingsMessages.useT();
  return (
    <>
      <PageHeader title={t('page.title')} description={t('page.subtitle')} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' }, gap: { xs: 2, md: 3 }, alignItems: 'start' }}>
        <Box data-section="nav" sx={{ position: { md: 'sticky' }, top: { md: 88 }, minWidth: 0 }}>
          <Panel sx={{ px: { xs: 1, md: 0 }, py: { xs: 0, md: 1 }, overflow: 'hidden' }}>
            <SectionNav idPrefix={SETTINGS_ID_PREFIX} ariaLabel={t('page.navAriaLabel')} value={tab} onChange={onTab}
              items={SETTINGS_TABS.map((value) => ({ value, icon: SETTINGS_TAB_ICONS[value], label: t(`tabs.${value}.label`), description: t(`tabs.${value}.description`) }))} />
          </Panel>
        </Box>
        <Box component="section" data-section="panel" {...sectionPanelProps(SETTINGS_ID_PREFIX, tab)} sx={{ minWidth: 0 }}>
          <Panel sx={{ px: { xs: 2, md: 3.5 }, pt: { xs: 2.5, md: 3 }, pb: { xs: 3, md: 3.5 } }}>
            <Box sx={{ mb: { xs: 2.5, md: 3.5 } }}>
              <Typography component="h2" variant="h3">{t(`tabs.${tab}.label`)}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t(`tabs.${tab}.description`)}</Typography>
            </Box>
            {children}
          </Panel>
        </Box>
      </Box>
    </>
  );
}
