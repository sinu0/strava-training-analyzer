import { Box, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { EmptyValue, StatusPill, useTokens } from '@/ui';

function formatDay(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(getLocale(), { timeZone: 'UTC' });
}

/** Period legend: coloured dot, eyebrow label, date range. */
export function PeriodLabel({ label, from, to, dotColor }: { label: string; from: string; to: string; dotColor: string }) {
  const tokens = useTokens();
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
      <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: dotColor, flexShrink: 0 }} />
      <Box>
        <Typography variant="overline" sx={{ color: 'text.secondary', display: 'block', lineHeight: 1.4 }}>{label}</Typography>
        <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>{formatDay(from)} – {formatDay(to)}</Typography>
      </Box>
    </Stack>
  );
}

/** Relative change B vs A as a quiet pill; no baseline → calm dash. */
export function ChangePill({ current, previous, noBaseLabel }: { current: number; previous: number; noBaseLabel: string }) {
  if (previous === 0) return <EmptyValue label={noBaseLabel} showLabel />;
  const change = (current - previous) / previous;
  const label = new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(change);
  return <StatusPill size="sm" variant="outline" tone={change > 0 ? 'success' : 'neutral'} label={label} />;
}
