import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { weatherMessages } from '@/components/weather/messages';
import WeatherConditionIcon from '@/components/weather/WeatherConditionIcon';
import { formatDayName, isToday } from '@/components/weather/weatherWidgetUtils';
import type { GradientDay, HourScore } from '@/types/analytics';
import { EmptyValue, ProgressTrack, StatusList, StatusRow, useTokens } from '@/ui';

const inWindow = (hour: string, start?: string, end?: string) => !!start && !!end && hour >= start && hour < end;

/** Today's ride hours (05–22) as a scrollable row: hour, condition, temperature and a score bar; the best window is marked. */
export function HourlyForecast({ day }: { day: GradientDay }) {
  const t = weatherMessages.useT();
  const tokens = useTokens();
  const hours = day.hourlyScores.filter((hour: HourScore) => hour.hour >= '05:00' && hour.hour <= '22:00');

  return (
    <Box
      role="list"
      aria-label={t('forecastViews.hourlyLabel')}
      sx={{ display: 'flex', gap: 0.5, overflowX: 'auto', pb: 1, mx: -0.5, px: 0.5 }}
    >
      {hours.map((hour) => {
        const best = inWindow(hour.hour, day.bestWindowStart, day.bestWindowEnd);
        return (
          <Tooltip
            key={hour.hour}
            title={t('forecastViews.hourDetail', {
              hour: hour.hour, score: hour.score, temp: Math.round(hour.temperature),
              wind: Math.round(hour.windSpeed), rain: hour.precipitation,
            })}
          >
            <Box
              role="listitem"
              tabIndex={0}
              aria-label={t('forecastViews.hourDetail', {
                hour: hour.hour, score: hour.score, temp: Math.round(hour.temperature),
                wind: Math.round(hour.windSpeed), rain: hour.precipitation,
              })}
              sx={{
                flex: '1 0 56px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.75,
                py: 1.25,
                borderRadius: `${tokens.radius.control}px`,
                bgcolor: best ? tokens.activeOverlay : 'transparent',
                outline: 'none',
                '&:focus-visible': { boxShadow: tokens.focusRing },
              }}
            >
              <Typography variant="caption" sx={{ color: best ? tokens.action.primaryInk : 'text.secondary', fontWeight: tokens.type.weight.label }}>
                {hour.hour.slice(0, 2)}
              </Typography>
              <WeatherConditionIcon code={hour.weatherCode} size={22} alt="" />
              <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label, fontVariantNumeric: 'tabular-nums' }}>
                {Math.round(hour.temperature)}°
              </Typography>
              <Box sx={{ height: 36, width: 6, display: 'flex', alignItems: 'flex-end', borderRadius: 3, bgcolor: tokens.trackBg }}>
                <Box sx={{
                  width: '100%', height: `${Math.max(8, hour.score)}%`, borderRadius: 3,
                  bgcolor: best ? tokens.chart.primary : alpha(tokens.chart.primary, 0.35),
                }} />
              </Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                {Math.round(hour.windSpeed)} km/h
              </Typography>
            </Box>
          </Tooltip>
        );
      })}
    </Box>
  );
}

/** The week as divided rows: condition, temperatures, wind and rain, the best two-hour window and the day score. */
export function WeekForecast({ days }: { days: GradientDay[] }) {
  const t = weatherMessages.useT();
  return (
    <StatusList ariaLabel={t('forecastViews.week')}>
      {days.map((day) => (
        <StatusRow
          key={day.date}
          icon={<WeatherConditionIcon code={day.weatherCode} size={22} alt="" />}
          label={isToday(day.date) ? t('forecastViews.today') : formatDayName(day.date)}
          description={t('forecastViews.dayDetail', {
            min: Math.round(day.tempMin), max: Math.round(day.tempMax),
            wind: Math.round(day.windSpeedMax), rain: day.precipitationSum,
          })}
        >
          <Stack spacing={0.5} sx={{ alignItems: 'flex-end', minWidth: 96 }}>
            {day.bestWindowStart ? (
              <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                {day.bestWindowStart}–{day.bestWindowEnd ?? ''}
              </Typography>
            ) : <EmptyValue label={t('forecastViews.noWindow')} showLabel />}
            <Box sx={{ width: 96 }}>
              <ProgressTrack value={day.dailyScore} size="xs" ariaLabel={t('forecastViews.score', { score: day.dailyScore })} />
            </Box>
          </Stack>
        </StatusRow>
      ))}
    </StatusList>
  );
}
