import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import ScaleOutlinedIcon from '@mui/icons-material/ScaleOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import { Box, Stack } from '@mui/material';

import { PageHeader, Panel, StatusList, StatusRow } from '@/ui';

import { moreMessages } from './messages';

import type { ReactElement, ReactNode } from 'react';

type Item = 'weather' | 'profile' | 'health' | 'weight' | 'data' | 'settings';

const GROUPS: Array<{ key: 'athlete' | 'app'; items: Array<{ key: Item; path: string; icon: ReactElement }> }> = [
  { key: 'athlete', items: [
    { key: 'weather', path: '/weather', icon: <CloudOutlinedIcon /> },
    { key: 'profile', path: '/profile', icon: <PersonOutlineIcon /> },
    { key: 'health', path: '/health', icon: <MonitorHeartOutlinedIcon /> },
    { key: 'weight', path: '/weight', icon: <ScaleOutlinedIcon /> },
  ] },
  { key: 'app', items: [
    { key: 'data', path: '/data', icon: <DataObjectOutlinedIcon /> },
    { key: 'settings', path: '/settings', icon: <SettingsOutlinedIcon /> },
  ] },
];

export interface MoreViewProps {
  /** The bottom-bar shortcut picker, or its loading / error line. */
  shortcuts: ReactNode;
}

/** More `/more` as a divided list: secondary destinations in two groups, then the mobile shortcut picker. Props only. */
export default function MoreView({ shortcuts }: MoreViewProps) {
  const t = moreMessages.useT();
  return (
    <Stack spacing={3}>
      <PageHeader title={t('title')} description={t('subtitle')} />
      {GROUPS.map((group) => (
        <Box key={group.key} data-section={group.key}>
          <Panel title={t(`groups.${group.key}`)}>
            <StatusList ariaLabel={t(`groups.${group.key}`)}>
              {group.items.map((item) => (
                <StatusRow key={item.key} icon={item.icon} label={t(`items.${item.key}.label`)} description={t(`items.${item.key}.description`)} to={item.path} />
              ))}
            </StatusList>
          </Panel>
        </Box>
      ))}
      <Box data-section="shortcuts"><Panel>{shortcuts}</Panel></Box>
    </Stack>
  );
}
