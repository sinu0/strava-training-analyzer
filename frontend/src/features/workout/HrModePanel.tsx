import { Stack, Typography } from '@mui/material';

import { Metric, Panel } from '@/ui';

import { workoutMessages } from './messages';

import type { HrModeSummary } from './hrModeSummary';

/** Heart-rate mode ride in the workout summary: time on the pulse target and the power drift at that pulse. */
export default function HrModePanel({ summary }: { summary: HrModeSummary }) {
  const t = workoutMessages.useT();
  const drift = summary.driftPct == null ? undefined : t('hrMode.perBeat', { value: `${summary.driftPct > 0 ? '+' : ''}${summary.driftPct}%` });
  return (
    <Panel variant="inset" sx={{ mb: 3 }}>
      <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('hrMode.title', { minutes: summary.minutes })}</Typography>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 3 }}>
        <Metric variant="stat" label={t('hrMode.inTarget')} value={summary.inTargetPct ?? '—'} unit={summary.inTargetPct != null ? '%' : undefined} />
        <Metric variant="stat" label={t('hrMode.avgBpm')} value={summary.avgBpm ?? '—'} unit="bpm" />
        <Metric variant="stat" label={t('hrMode.power')} value={`${summary.firstHalfWatts} → ${summary.secondHalfWatts}`} unit="W" hint={drift} />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t('hrMode.explain')}</Typography>
    </Panel>
  );
}
