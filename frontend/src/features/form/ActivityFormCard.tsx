import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { getLocale } from '@/i18n';
import { Metric, StatusList, StatusPill, StatusRow, Widget } from '@/ui';

import { formatSignedPct, formTone, toFormClass } from './formFormat';
import { formMessages } from './messages';
import { useActivityForm } from './useForm';

import type { ActivityForm, EffortForm } from './types';

const COLLAPSED_ROWS = 5;

function effortDelta(effort: EffortForm) {
  return effort.powerDeltaPct ?? effort.speedDeltaPct ?? null;
}

function EffortRow({ effort }: { effort: EffortForm }) {
  const t = formMessages.useT();
  const locale = getLocale();
  const speed = (value?: number | null) => (value == null ? '–'
    : new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(value));
  const delta = effortDelta(effort);
  return (
    <StatusRow
      label={effort.segmentName ?? t('activity.unnamedSegment', { id: effort.segmentId ?? '' })}
      description={`${t('activity.colSpeed')}: ${speed(effort.actualSpeedKmh)} · ${t('activity.colExpected')}: ${speed(effort.expectedSpeedKmh)} km/h${effort.powerDeltaPct != null ? ` · ${t('activity.colPower')}: ${formatSignedPct(effort.powerDeltaPct)}` : ''}`}>
      <StatusPill size="sm" variant="outline" tone={delta != null && delta > 0 ? 'success' : 'neutral'} label={formatSignedPct(delta)} />
    </StatusRow>
  );
}

export function ActivityFormContent({ form }: { form: ActivityForm }) {
  const t = formMessages.useT();
  const [expanded, setExpanded] = useState(false);
  const summary = form.summary ?? {};
  const formClass = toFormClass(summary.formClass);
  const efforts = (form.efforts ?? []).filter(effort => effortDelta(effort) != null);
  const visible = expanded ? efforts : efforts.slice(0, COLLAPSED_ROWS);
  return (
    <Widget
      title={t('activity.title')}
      subtitle={t('activity.explanation')}
      icon={<InsightsOutlinedIcon />}
      action={<StatusPill variant="outline" tone={formTone(formClass)} label={t(`classes.${formClass}`)} />}
    >
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 2 }}>
        <Metric variant="stat" size="lg" label={t('activity.vsNorm')} value={formatSignedPct(summary.deviationPct)} />
        <Metric variant="stat" size="lg" label={t('activity.vsModel')} value={formatSignedPct(summary.formIndexPct)} />
        <Metric variant="stat" size="lg" label={t('activity.confidence')} value={`${Math.round((summary.confidence ?? 0) * 100)}%`} />
        <Metric variant="stat" size="lg" label={t('activity.efforts')} value={summary.effortCount ?? 0} />
      </Stack>
      {visible.length > 0 ? (
        <Box sx={{ mt: 2 }}>
          <StatusList ariaLabel={t('activity.efforts')}>
            {visible.map(effort => <EffortRow key={effort.effortId} effort={effort} />)}
          </StatusList>
          {efforts.length > COLLAPSED_ROWS ? (
            <Button size="small" sx={{ mt: 1 }} onClick={() => setExpanded(value => !value)}>
              {expanded ? t('activity.showLess') : t('activity.showAll', { count: efforts.length })}
            </Button>
          ) : null}
        </Box>
      ) : null}
      {summary.afterBreak ? (
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1.5 }}>
          {t('activity.afterBreak')}
        </Typography>
      ) : null}
      {form.modelVersion ? (
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1.5 }}>
          {t('activity.modelVersion', { version: form.modelVersion })}
        </Typography>
      ) : null}
    </Widget>
  );
}

/** Form of one ride; renders nothing when the ride has no score. */
export default function ActivityFormCard({ activityId }: { activityId: string }) {
  const form = useActivityForm(activityId);
  if (!form.data) return null;
  return <ActivityFormContent form={form.data} />;
}
