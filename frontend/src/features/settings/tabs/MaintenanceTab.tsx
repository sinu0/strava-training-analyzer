import MapIcon from '@mui/icons-material/MapOutlined';
import { Typography } from '@mui/material';
import { useState } from 'react';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import { adminMessages } from '@/features/settings/admin/messages';
import { useRebuildHeatmap } from '@/features/settings/useSync';
import { ActionRow, StatusList } from '@/ui';

/** History rebuilds as one divided list of rows, each with a quiet action and its result note. */
export default function MaintenanceTab() {
  const t = adminMessages.useT();
  const rebuildHeatmap = useRebuildHeatmap();
  const [confirming, setConfirming] = useState(false);

  const result = rebuildHeatmap.isSuccess ? <Typography variant="body2" color="text.secondary">{t('page.heatmap.success')}</Typography>
    : rebuildHeatmap.isError ? <Typography role="alert" variant="body2" color="error.main">{t('page.heatmap.error')}</Typography>
      : null;

  return (
    <>
      <StatusList ariaLabel={t('page.listLabel')}>
        <ActionRow
          icon={<MapIcon />} label={t('page.heatmap.title')} description={t('page.heatmap.subtitle')}
          actionLabel={rebuildHeatmap.isPending ? t('page.heatmap.pending') : t('page.heatmap.idle')} nameWithLabel={false}
          pending={rebuildHeatmap.isPending} value={result}
          onClick={() => setConfirming(true)}
        />
      </StatusList>
      <ConfirmDialog
        open={confirming}
        title={t('page.heatmap.confirmTitle')}
        message={t('page.heatmap.confirmMessage')}
        confirmLabel={t('page.heatmap.idle')}
        onConfirm={() => { setConfirming(false); rebuildHeatmap.mutate(); }}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
