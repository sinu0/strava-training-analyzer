import {
  Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { useState } from 'react';

import ConfirmDelete from '@/components/common/ConfirmDelete';
import PolishDateField from '@/components/common/PolishDateField';
import { getLocale } from '@/i18n';
import { SettingsSection, SettingsStack, ErrorState, LoadingState, StatusItem, StatusList, StatusPill } from '@/ui';

import { sensorMessages } from './messages';
import { trustTone, type SensorKey, type StatusKey, type TrustKey } from './sensorFormat';
import { useCreatePeriod, useDeletePeriod, useSensorPeriods, useUpdatePeriodStatus } from './useSensors';

import type { SensorKind, SensorPeriod, SensorTrust } from './types';

function formatDate(value?: string) {
  return value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(getLocale()) : '';
}

function PeriodRow({ period }: { period: SensorPeriod }) {
  const t = sensorMessages.useT();
  const updateStatus = useUpdatePeriodStatus();
  const remove = useDeletePeriod();
  const proposed = period.status === 'PROPOSED';
  const busy = updateStatus.isPending || remove.isPending;
  // the detector stores its finding as an English note
  const found = period.source === 'DETECTED' ? /^median ratio ([\d.]+) over (\d+) rides$/.exec(period.note ?? '') : null;
  const off = found ? Math.round((Number(found[1]) - 1) * 100) : 0;
  const note = found ? t(off < 0 ? 'periods.detectedLow' : 'periods.detectedHigh', { pct: Math.abs(off), count: Number(found[2]) }) : period.note;
  return (
    <StatusItem sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
          <Typography variant="subtitle2">{t(`sensor.${period.sensor}` as SensorKey)}</Typography>
          <Typography variant="body2">{formatDate(period.from)} – {period.to ? formatDate(period.to) : t('periods.open')}</Typography>
          <StatusPill size="sm" variant="outline" dot tone={trustTone(period.trust)} label={t(`trust.${period.trust}` as TrustKey)} />
          {period.strict ? <StatusPill size="sm" variant="outline" label={t('periods.strict')} /> : null}
          {period.status !== 'ACTIVE' ? <StatusPill size="sm" variant="outline" label={t(`status.${period.status}` as StatusKey)} /> : null}
          {period.source === 'DETECTED' ? <StatusPill size="sm" variant="outline" label={t('periods.detected')} /> : null}
        </Stack>
        {note ? <Typography color="text.secondary" variant="body2" sx={{ mt: 0.25 }}>{note}</Typography> : null}
      </Box>
      <Stack direction="row" spacing={0.75}>
        {proposed ? (
          <>
            <Button size="small" variant="outlined" disabled={busy}
              onClick={() => updateStatus.mutate({ id: period.id as string, status: 'ACTIVE' })}>{t('periods.confirm')}</Button>
            <Button size="small" disabled={busy}
              onClick={() => updateStatus.mutate({ id: period.id as string, status: 'REJECTED' })}>{t('periods.reject')}</Button>
          </>
        ) : (
          <ConfirmDelete name={`${t(`sensor.${period.sensor}` as SensorKey)} ${formatDate(period.from)} – ${period.to ? formatDate(period.to) : t('periods.open')}`}
            onConfirm={() => remove.mutate(period.id as string)}>
            {(ask) => <Button size="small" color="inherit" disabled={busy} onClick={ask}>{t('periods.remove')}</Button>}
          </ConfirmDelete>
        )}
      </Stack>
    </StatusItem>
  );
}

function AddPeriodForm() {
  const t = sensorMessages.useT();
  const create = useCreatePeriod();
  const [sensor, setSensor] = useState<SensorKind>('POWER');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [trust, setTrust] = useState<SensorTrust>('SUSPECT');
  const [strict, setStrict] = useState(false);
  const [note, setNote] = useState('');

  return (
    <SettingsSection title={t('form.title')}>
      <Stack spacing={1.5} sx={{ mt: 0.5 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
        <TextField select size="small" label={t('form.sensor')} value={sensor} onChange={e => setSensor(e.target.value as SensorKind)} sx={{ minWidth: 120 }}>
          <MenuItem value="POWER">{t('sensor.POWER')}</MenuItem>
          <MenuItem value="HR">{t('sensor.HR')}</MenuItem>
        </TextField>
        <PolishDateField size="small" label={t('form.from')} value={from} onChange={setFrom} slotProps={{ inputLabel: { shrink: true } }} />
        <PolishDateField size="small" label={t('form.to')} helperText={t('form.toHelp')} value={to} notBefore={from} onChange={setTo} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField select size="small" label={t('form.trust')} value={trust} onChange={e => setTrust(e.target.value as SensorTrust)} sx={{ minWidth: 150 }}>
          {(['TRUSTED', 'SUSPECT', 'UNTRUSTED'] as const).map(value => (
            <MenuItem key={value} value={value}>{t(`trust.${value}`)}</MenuItem>
          ))}
        </TextField>
      </Stack>
      <TextField size="small" label={t('form.note')} value={note} onChange={e => setNote(e.target.value)} />
      <FormControlLabel control={<Checkbox checked={strict} onChange={(_, checked) => setStrict(checked)} />} label={t('form.strict')} />
      {create.isError ? <Typography color="error.main" role="alert" variant="body2">{t('form.error')}</Typography> : null}
      <Box>
        <Button
          variant="outlined"
          disabled={!from || create.isPending}
          onClick={() => create.mutate(
            { sensor, from, to: to || undefined, trust, strict, note: note.trim() || undefined },
            { onSuccess: () => { setFrom(''); setTo(''); setNote(''); setStrict(false); } },
          )}
        >
          {t('form.add')}
        </Button>
      </Box>
      </Stack>
    </SettingsSection>
  );
}

export default function SensorPeriodsSection() {
  const t = sensorMessages.useT();
  const periods = useSensorPeriods();
  const all = periods.data ?? [];
  const proposals = all.filter(period => period.status === 'PROPOSED');
  const rest = all.filter(period => period.status !== 'PROPOSED');

  return (
    <SettingsStack>
      {proposals.length > 0 ? (
        <SettingsSection title={t('periods.proposalsTitle')} description={t('periods.proposalsDescription')}>
          <StatusList ariaLabel={t('periods.proposalsTitle')}>{proposals.map(period => <PeriodRow key={period.id} period={period} />)}</StatusList>
        </SettingsSection>
      ) : null}
      <SettingsSection title={t('periods.title')} description={t('periods.description')}>
        {periods.isLoading ? <LoadingState /> : null}
        {periods.isError ? <ErrorState message={t('activity.loadError')} onRetry={() => void periods.refetch()} /> : null}
        {periods.data && rest.length === 0 ? (
          <Typography color="text.secondary" variant="body2">{t('periods.empty')}</Typography>
        ) : null}
        {rest.length > 0 ? <StatusList ariaLabel={t('periods.title')}>{rest.map(period => <PeriodRow key={period.id} period={period} />)}</StatusList> : null}
      </SettingsSection>
      <AddPeriodForm />
    </SettingsStack>
  );
}
