import { Box, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useRef } from 'react';

import { profileMessages } from '@/features/profile/messages';
import { useStreakCalendar, useStreakStats } from '@/hooks/useStreak';
import { localized } from '@/i18n';
import { Metric, useTokens } from '@/ui';
import { formatDate } from '@/utils/formatters';
import { localDate } from '@/utils/localDate';

const MONTH_LABELS = localized({
  pl: ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
});
const DAY_LABELS_SHORT = localized({
  pl: ['Pon', '', 'Śro', '', 'Pią', '', 'Nie'],
  en: ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'],
});

const CELL_SIZE = 13;
const CELL_GAP = 3;
const CELL_RX = 3;
const LEFT_PAD = 36;
const TOP_PAD = 20;
const BOTTOM_PAD = 10;

export default function StreakHeatmap() {
  const currentYear = new Date().getFullYear();
  const { data: calendar } = useStreakCalendar(currentYear);
  const { data: stats } = useStreakStats();
  const tokens = useTokens();
  const theme = useTheme();
  const t = profileMessages.useT();
  // One accent ramp (empty day → heaviest) instead of the legacy green heatmap palette.
  const LEVEL_COLORS = [tokens.chart.grid, ...[0.3, 0.5, 0.75, 1].map(level => alpha(tokens.chart.primary, level))];
  const ink = { label: tokens.chart.tick, quiet: alpha(tokens.chart.tick, 0.6), cellEdge: tokens.surfaceBorder };

  // a phone shows about four months of the year: start with the ones up to today, not with January
  const scroller = useRef<HTMLDivElement>(null);
  const ready = calendar != null && stats != null;
  useEffect(() => {
    const box = scroller.current;
    if (!ready || !box) return;
    const today = localDate();
    const week = calendar.weeks.findIndex((w) => w.days.some((day) => day.date === today));
    if (week >= 0) box.scrollLeft = LEFT_PAD + (week + 1) * (CELL_SIZE + CELL_GAP) - box.clientWidth;
  }, [ready, calendar]);

  if (!calendar || !stats) return null;

  const weekCount = calendar.weeks.length;
  const step = CELL_SIZE + CELL_GAP;
  const svgWidth = LEFT_PAD + weekCount * step + 10;
  const svgHeight = TOP_PAD + 7 * step + BOTTOM_PAD;

  return (
    <Box>
      <Stack direction="row" useFlexGap sx={{ gap: 4, flexWrap: 'wrap', mb: 2 }}>
        <Metric variant="stat" size="md" label={t('streak.current')} value={stats.currentStreak} />
        <Metric variant="stat" size="md" label={t('streak.longest')} value={stats.longestStreak} />
        <Metric variant="stat" size="md" label={t('streak.activeDays')} value={stats.totalActiveDays} />
      </Stack>

      <Box ref={scroller} tabIndex={0} sx={{ overflowX: 'auto', pb: 1 }}>
        <svg width={svgWidth} height={svgHeight} style={{ minWidth: svgWidth }}>
          {/* Month labels */}
          {(() => {
            const elements: React.ReactNode[] = [];
            let lastMonth = '';
            calendar.weeks.forEach((week, wi) => {
              // the week's last day: a week holding the 1st belongs to the new month, so two labels never collide
              const date = week.days[week.days.length - 1]?.date;
              if (!date) return;
              const monthLabel = MONTH_LABELS[Number.parseInt(date.slice(5, 7), 10) - 1];
              if (monthLabel && monthLabel !== lastMonth) {
                lastMonth = monthLabel;
                elements.push(
                  <text
                    key={date.slice(0, 7)}
                    x={LEFT_PAD + wi * step}
                    y={TOP_PAD - 6}
                    fill={theme.palette.text.secondary}
                    fontSize={11}
                    fontWeight={600}
                  >
                    {monthLabel}
                  </text>
                );
              }
            });
            return elements;
          })()}

          {/* Day labels */}
          {DAY_LABELS_SHORT.map((label, i) => (
            <text
              key={['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'][i]}
              x={LEFT_PAD - 6}
              y={TOP_PAD + i * step + CELL_SIZE - 3}
              textAnchor="end"
              fill={i % 2 === 1 ? ink.quiet : ink.label}
              fontSize={10}
            >
              {label}
            </text>
          ))}

          {/* Grid cells */}
          {calendar.weeks.map((week, wi) =>
            week.days.map((day, di) => (
              <g key={day.date}>
                <title>{t('streak.cellTitle', { date: formatDate(day.date), count: day.level > 0 ? day.level : 0 })}</title>
                <rect
                  x={LEFT_PAD + wi * step}
                  y={TOP_PAD + di * step}
                  width={CELL_SIZE}
                  height={CELL_SIZE}
                  rx={CELL_RX}
                  fill={LEVEL_COLORS[day.level] ?? LEVEL_COLORS[0]}
                  stroke={day.level === 0 ? ink.cellEdge : 'transparent'}
                  strokeWidth={day.level === 0 ? 1 : 0}
                />
              </g>
            ))
          )}
        </svg>
      </Box>
      {/* outside the scrolled box, or it would leave with January */}
      <Stack direction="row" useFlexGap sx={{ gap: 0.25, alignItems: 'center' }}>
        <Typography variant="caption" sx={{ mr: 0.5 }}>{t('streak.less')}</Typography>
        <svg width={LEVEL_COLORS.length * (CELL_SIZE + 2)} height={CELL_SIZE} aria-hidden>
          {LEVEL_COLORS.map((color, i) => (
            <rect key={color} x={i * (CELL_SIZE + 2)} width={CELL_SIZE} height={CELL_SIZE} rx={2} fill={color} stroke={ink.cellEdge} strokeWidth={1} />
          ))}
        </svg>
        <Typography variant="caption" sx={{ ml: 0.5 }}>{t('streak.more')}</Typography>
      </Stack>
    </Box>
  );
}
