import CloudIcon from '@mui/icons-material/CloudOutlined';
import LockIcon from '@mui/icons-material/LockOutlined';
import SyncIcon from '@mui/icons-material/Sync';

import SettingsSection from '@/components/settings/SettingsSection';
import { adminMessages } from '@/features/settings/admin/messages';
import { StatusList, StatusRow } from '@/ui';

/** How background sync, weather refresh and sign-in work — plain divided rows, no card. */
export default function BackgroundJobsInfo() {
  const t = adminMessages.useT();
  return (
    <SettingsSection title={t('dashboard.infoTitle')}>
      <StatusList ariaLabel={t('dashboard.infoTitle')}>
        <StatusRow icon={<SyncIcon />} label={t('dashboard.info.syncTitle')} description={t('dashboard.info.syncBody')} />
        <StatusRow icon={<CloudIcon />} label={t('dashboard.info.weatherTitle')} description={t('dashboard.info.weatherBody')} />
        <StatusRow icon={<LockIcon />} label={t('dashboard.info.loginTitle')} description={t('dashboard.info.loginBody')} />
      </StatusList>
    </SettingsSection>
  );
}
