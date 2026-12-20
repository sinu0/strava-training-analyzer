import MapIcon from '@mui/icons-material/MapOutlined';
import { Typography } from '@mui/material';

import { adminMessages } from '@/features/settings/admin/messages';
import { useRebuildHeatmap } from '@/features/settings/useSync';
import { ActionRow, StatusList } from '@/ui';

const done = (text: string) => <Typography variant="body2" color="text.secondary">{text}</Typography>;

/** History rebuilds as one divided list of rows, each with a quiet action and its result note. */
export default function MaintenanceTab() {
  const t = adminMessages.useT();
  const rebuildHeatmap = useRebuildHeatmap();

  return (
    <StatusList ariaLabel={t('page.listLabel')}>
      <ActionRow
        icon={<MapIcon />} label={t('page.heatmap.title')} description={t('page.heatmap.subtitle')}
        actionLabel={rebuildHeatmap.isPending ? t('page.heatmap.pending') : t('page.heatmap.idle')} nameWithLabel={false}
        pending={rebuildHeatmap.isPending} value={rebuildHeatmap.isSuccess ? done(t('page.heatmap.success')) : null}
        onClick={() => rebuildHeatmap.mutate()}
      />
    </StatusList>
  );
}
