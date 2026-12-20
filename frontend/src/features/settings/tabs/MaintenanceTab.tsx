import MapIcon from '@mui/icons-material/MapOutlined';
import TimelineIcon from '@mui/icons-material/TimelineOutlined';
import { Typography } from '@mui/material';

import { ActionRow } from '@/components/settings/SettingsSection';
import { adminMessages } from '@/features/settings/admin/messages';
import TrainingEffectsSection from '@/features/settings/admin/TrainingEffectsSection';
import { useRebuildFtpHistory, useRebuildHeatmap, useRecalculateAllTrainingEffects } from '@/features/settings/useSync';
import { StatusList } from '@/ui';

const done = (text: string) => <Typography variant="body2" color="text.secondary">{text}</Typography>;

/** History rebuilds as one divided list of rows, each with a quiet action and its result note. */
export default function MaintenanceTab() {
  const t = adminMessages.useT();
  const rebuildHeatmap = useRebuildHeatmap();
  const rebuildFtpHistory = useRebuildFtpHistory();
  const recalculateAllTe = useRecalculateAllTrainingEffects();

  return (
    <StatusList ariaLabel={t('page.listLabel')}>
      <ActionRow
        icon={<MapIcon />} label={t('page.heatmap.title')} description={t('page.heatmap.subtitle')}
        actionLabel={rebuildHeatmap.isPending ? t('page.heatmap.pending') : t('page.heatmap.idle')} nameWithLabel={false}
        pending={rebuildHeatmap.isPending} value={rebuildHeatmap.isSuccess ? done(t('page.heatmap.success')) : null}
        onClick={() => rebuildHeatmap.mutate()}
      />
      <ActionRow
        icon={<TimelineIcon />} label={t('page.ftpHistory.title')} description={t('page.ftpHistory.subtitle')}
        actionLabel={rebuildFtpHistory.isPending ? t('page.ftpHistory.pending') : t('page.ftpHistory.idle')} nameWithLabel={false}
        pending={rebuildFtpHistory.isPending} value={rebuildFtpHistory.isSuccess ? done(t('page.ftpHistory.success')) : null}
        onClick={() => rebuildFtpHistory.mutate()}
      />
      <TrainingEffectsSection
        pending={recalculateAllTe.isPending}
        data={recalculateAllTe.data}
        error={recalculateAllTe.error}
        onRecalculate={() => recalculateAllTe.mutate()}
      />
    </StatusList>
  );
}
