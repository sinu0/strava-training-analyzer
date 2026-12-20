import { Box, CircularProgress, Stack } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import apiClient from '@/api/client';
import PullToRefreshPanel from '@/components/common/PullToRefreshPanel';
import { useHealthOverview, useHealthTimeline, useRecoveryStatus } from '@/hooks/useHealth';
import { getLocale } from '@/i18n';
import { Page, SkeletonCard } from '@/ui';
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
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSaveMetrics = async () => {
    setSaving(true);
    setSaveError(null);
    const body: Record<string, number> = {};
    const h = parseFloat(hrvVal); if (!isNaN(h)) body.hrvRmssd = h;
    const r = parseInt(rhrVal); if (!isNaN(r)) body.restingHrBpm = r;
    const s = parseInt(sleepVal); if (!isNaN(s)) body.sleepScore = s;
    const b = parseInt(bodyBatteryVal); if (!isNaN(b)) body.bodyBattery = b;
    const st = parseInt(stressVal); if (!isNaN(st)) body.stressAvg = st;
    if (Object.keys(body).length > 0) {
      try {
        await apiClient.put('/health/metrics', body);
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : t('saveError'));
      }
    }
    setSaving(false);
    queryClient.invalidateQueries({ queryKey: ['healthOverview'] });
    queryClient.invalidateQueries({ queryKey: ['healthTimeline'] });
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
    { key: 'hrv', label: t('form.hrv'), value: hrvVal, onChange: setHrvVal },
    { key: 'restingHr', label: t('form.restingHr'), value: rhrVal, onChange: setRhrVal },
    { key: 'sleep', label: t('form.sleep'), value: sleepVal, onChange: setSleepVal },
    { key: 'bodyBattery', label: t('metrics.bodyBattery'), value: bodyBatteryVal, onChange: setBodyBatteryVal },
    { key: 'stress', label: t('form.stress'), value: stressVal, onChange: setStressVal },
  ];

  return (
    <Page maxWidth={1480}>
      <PullToRefreshPanel
        onRefresh={async () => {
          await queryClient.refetchQueries();
        }}
      >
        <HealthView model={model} entry={{ fields, saving, error: saveError, onSave: () => void handleSaveMetrics() }} />
      </PullToRefreshPanel>
    </Page>
  );
}
