import { Alert, Button, Typography } from '@mui/material';

import { useUpdateProfile } from '@/features/profile/useProfile';
import { Metric, Panel } from '@/ui';

import { workoutMessages } from './messages';

import type { RampTestResult } from './rampTest';

export interface RampTestPanelProps {
  result: RampTestResult | null;
  /** FTP the test ran with (from the profile). */
  currentFtp: number | null;
}

/** Ramp test outcome in the workout summary: the FTP it suggests and one button to put it in the profile — never automatic. */
export default function RampTestPanel({ result, currentFtp }: RampTestPanelProps) {
  const t = workoutMessages.useT();
  const update = useUpdateProfile();
  if (!result) return <Alert severity="info" sx={{ mb: 3 }}>{t('rampTest.noResult')}</Alert>;
  const same = currentFtp === result.ftpWatts;
  return (
    <Panel variant="inset" sx={{ mb: 3 }}>
      <Metric label={t('rampTest.suggested')} value={result.ftpWatts} unit="W" />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {t('rampTest.explain', { best: result.bestMinuteWatts, current: currentFtp ?? '—' })}
      </Typography>
      {update.isSuccess ? <Alert severity="success" sx={{ mt: 1.5 }}>{t('rampTest.saved', { ftp: result.ftpWatts })}</Alert> : null}
      {update.isError ? <Alert severity="error" sx={{ mt: 1.5 }}>{t('rampTest.saveFailed')}</Alert> : null}
      {!update.isSuccess && !same ? (
        <Button variant="contained" sx={{ mt: 1.5 }} disabled={update.isPending} onClick={() => update.mutate({ ftpWatts: result.ftpWatts })}>
          {t('rampTest.setFtp', { ftp: result.ftpWatts })}
        </Button>
      ) : null}
    </Panel>
  );
}
