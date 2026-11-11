import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import ScaleOutlinedIcon from '@mui/icons-material/ScaleOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import { Box, Typography } from '@mui/material';

import MobileNavigationSettings from '@/components/settings/MobileNavigationSettings';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { useI18n } from '@/i18n';
import { Page, StatusList, StatusRow } from '@/ui';

import type { ReactElement } from 'react';

const items: Array<{ key: 'weather' | 'profile' | 'health' | 'weight' | 'data' | 'settings'; path: string; icon: ReactElement }> = [
  { key: 'weather', path: '/weather', icon: <CloudOutlinedIcon /> },
  { key: 'profile', path: '/profile', icon: <PersonOutlineIcon /> },
  { key: 'health', path: '/health', icon: <MonitorHeartOutlinedIcon /> },
  { key: 'weight', path: '/weight', icon: <ScaleOutlinedIcon /> },
  { key: 'data', path: '/data', icon: <DataObjectOutlinedIcon /> },
  { key: 'settings', path: '/settings', icon: <SettingsOutlinedIcon /> },
];

/** Secondary destinations as one divided list, then the bottom-bar shortcut picker. */
export default function MorePage() {
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();
  const { t } = useI18n();
  return (
    <Page title={t('more.title')} subtitle={t('more.subtitle')} maxWidth={880}>
      <StatusList ariaLabel={t('more.title')}>
        {items.map((item) => (
          <StatusRow
            key={item.key}
            icon={item.icon}
            label={t(`more.items.${item.key}.label`)}
            description={t(`more.items.${item.key}.description`)}
            to={item.path}
          />
        ))}
      </StatusList>
      <Box sx={{ mt: { xs: 4, md: 5 } }}>
        {preferences.data ? (
          <MobileNavigationSettings
            headingLevel="h2"
            preferences={preferences.data}
            saving={savePreferences.isPending}
            onSave={async (nextPreferences) => {
              await savePreferences.mutateAsync(nextPreferences);
            }}
          />
        ) : (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {preferences.isError ? t('more.shortcutsError') : t('more.shortcutsLoading')}
          </Typography>
        )}
      </Box>
    </Page>
  );
}
