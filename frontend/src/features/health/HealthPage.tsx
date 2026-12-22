import { Box, CircularProgress, Stack } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import PullToRefreshPanel from '@/components/common/PullToRefreshPanel';
import { useHealthOverview, useHealthTimeline, useRecoveryStatus, useSaveHealthMetrics, type HealthMetricsInput } from '@/hooks/useHealth';
import { getLocale } from '@/i18n';
import { Page, SkeletonCard } from '@/ui';
import { getApiErrorMessage } from '@/utils/errorHandling';
import { localDate } from '@/utils/localDate';

import { buildHealthModel } from './healthModel';
import HealthView from './HealthView';
import { healthMessages } from './messages';

/** Adapter of the health screen: the three health hooks in, `HealthView` props out (`buildHealthModel`); owns the manual-entry save. */
export default function HealthPage() {
  const t = healthMessages.useT();
  const queryClient = useQueryClient();

  const today = new Date();
  const from30 = new Date(today);
  from30.setDate(from30.getDate() - 30);
  const fromStr = localDate(from30);
  const toStr = localDate(today);

  const { data: overview, isLoading: loadingOverview } = useHealthOverview(30);
  const { data: timeline, isLoading: loadingTimeline } = useHealthTimeline(fromStr, toStr);
  const { data: recovery, isLoading: loadingRecovery } = useRecoveryStatus();
  const locale = getLocale();
  const model = useMemo(() => buildHealthModel({ overview, timeline, recovery, t, locale }), [overview, timeline, recovery, t, locale]);

  const [hrvVal, setHrvVal] = useState('');
  const [rhrVal, setRhrVal] = useState('');
  const [sleepVal, setSleepVal] = useState('');
  const [bodyBatteryVal, setBodyBatteryVal] = useState('');
  const [stressVal, setStressVal] = useState('');
  const saveMetrics = useSaveHealthMetrics();
  const saveError = saveMetrics.error ? getApiErrorMessage(saveMetrics.error, t('saveError')) : null;

  const handleSaveMetrics = () => {
    const body: HealthMetricsInput = {};
    const h = parseFloat(hrvVal); if (!isNaN(h)) body.hrvRmssd = h;
    const r = parseInt(rhrVal); if (!isNaN(r)) body.restingHrBpm = r;
    const s = parseInt(sleepVal); if (!isNaN(s)) body.sleepScore = s;
    const b = parseInt(bodyBatteryVal); if (!isNaN(b)) body.bodyBattery = b;
    const st = parseInt(stressVal); if (!isNaN(st)) body.stressAvg = st;
    if (Object.keys(body).length > 0) saveMetrics.mutate(body);
  };

  if (loadingOverview || loadingTimeline || loadingRecovery) {
    return (
      <Page title={t('title')}>
        <Stack spacing={2.5}>
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 1 }}>
            <CircularProgress />
          </Box>
          <SkeletonCard height={220} />
          <SkeletonCard height={360} />
        </Stack>
      </Page>
    );
  }

  const fields = [
    { key: 'hrv', label: t('form.hrv'), value: hrvVal, onChange: setHrvVal, min: 1, max: 300 },
    { key: 'restingHr', label: t('form.restingHr'), value: rhrVal, onChange: setRhrVal, min: 25, max: 150 },
    { key: 'sleep', label: t('form.sleep'), value: sleepVal, onChange: setSleepVal, min: 0, max: 100 },
    { key: 'bodyBattery', label: t('metrics.bodyBattery'), value: bodyBatteryVal, onChange: setBodyBatteryVal, min: 0, max: 100 },
    { key: 'stress', label: t('form.stress'), value: stressVal, onChange: setStressVal, min: 0, max: 100 },
  ];

  return (
    <Page maxWidth={1480}>
      <PullToRefreshPanel
        onRefresh={async () => {
          await queryClient.refetchQueries();
        }}
      >
        <HealthView model={model} entry={{ fields, saving: saveMetrics.isPending, error: saveError, onSave: handleSaveMetrics }} />
      </PullToRefreshPanel>
    </Page>
  );
}
