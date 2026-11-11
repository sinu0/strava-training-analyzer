import { Typography } from '@mui/material';

import { activityMessages } from '@/components/activity/messages';
import type { ActivityMetricValue } from '@/features/history/types';
import { EmptyValue, StatusList, StatusRow } from '@/ui';
import { formatActivityMetric, getActivityMetricMetadata } from '@/utils/activityMetricMetadata';

/** Computed per-activity metrics as a divided list: label, what it means, value on the right. */
export default function ActivityMetricGrid({ metrics, ariaLabel }: { metrics: ActivityMetricValue[]; ariaLabel?: string }) {
  const t = activityMessages.useT();
  const numericMetrics = metrics.filter((item) => item.numericValue != null).slice(0, 8);

  if (numericMetrics.length === 0) {
    return <Typography component="div" sx={{ px: 1 }}><EmptyValue label={t('metricGrid.noMetrics')} showLabel /></Typography>;
  }

  return (
    <StatusList ariaLabel={ariaLabel}>
      {numericMetrics.map((item) => {
        const metadata = getActivityMetricMetadata(item.name);
        return (
          <StatusRow key={item.name} label={metadata.label} description={metadata.description}>
            <Typography variant="h6" component="span" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {formatActivityMetric(item.name, item.numericValue!)}
            </Typography>
          </StatusRow>
        );
      })}
    </StatusList>
  );
}
