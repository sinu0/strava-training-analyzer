
import AirIcon from '@mui/icons-material/Air';
import BedtimeIcon from '@mui/icons-material/Bedtime';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import LightModeIcon from '@mui/icons-material/LightMode';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import { Box, Button, Chip, Divider, LinearProgress, Popover, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState, type MouseEvent } from 'react';

import { weatherMessages } from '@/components/weather/messages';
import WeatherConditionIcon from '@/components/weather/WeatherConditionIcon';
import {
  WEATHER_SCORE_LEGEND,
  formatDayName,
  getCyclistForDay,
  getGradientColor,
  getTodayData,
  isToday,
} from '@/components/weather/weatherWidgetUtils';
import type { GradientDay, HourScore, WeatherGradient } from '@/types/analytics';
import {
  CHART_COLORS,
  STATUS_COLORS,
  WEATHER_METRIC_COLORS,
  alphaColor,
} from '@/utils/colors';
import { getWeatherIllustrationPath } from '@/utils/illustrationAssets';
import { getScoreColor, getScoreLabel } from '@/utils/scoreColor';

interface WeatherForecastViewsProps {
  gradient: WeatherGradient;
  view: 'today' | 'week';
  onViewChange: (view: 'today' | 'week') => void;
}

interface GradientStripProps {
  hours: HourScore[];
  bestStart?: string;
  bestEnd?: string;
}

function GradientStrip({ hours, bestStart, bestEnd }: GradientStripProps) {
  const t = weatherMessages.useT();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [selectedHour, setSelectedHour] = useState<HourScore | null>(null);

  const handleClick = (event: MouseEvent<HTMLElement>, hour: HourScore) => {
    setAnchorEl(event.currentTarget);
    setSelectedHour(hour);
  };

  const handleClose = () => {
    setAnchorEl(null);
    setSelectedHour(null);
  };

  const denominator = Math.max(hours.length - 1, 1);
  const stops = hours.map((hour, index) => {
    const percentage = (index / denominator) * 100;
    const hourNumber = parseInt(hour.hour.split(':')[0] ?? '0', 10);
    const color = getGradientColor(hour.score);
    const opacity = hourNumber < 6 || hourNumber > 22 ? 0.3 : 1;
    return { percentage, color, opacity };
  });

  const gradientStops = stops
    .map(({ percentage, color, opacity }) => `${alpha(color, opacity)} ${percentage.toFixed(1)}%`)
    .join(', ');

  const bestStartHr = bestStart ? parseInt(bestStart.split(':')[0] ?? '0', 10) : -1;
  const bestEndHr = bestEnd ? parseInt(bestEnd.split(':')[0] ?? '0', 10) : -1;

  return (
    <Box sx={{ position: 'relative' }}>
      <Box
        sx={{
          height: 28,
          borderRadius: 1.5,
          background: `linear-gradient(to right, ${gradientStops})`,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {bestStartHr >= 0 && bestEndHr > bestStartHr && (
          <Box
            sx={{
              position: 'absolute',
              left: `${(bestStartHr / 24) * 100}%`,
              width: `${((bestEndHr - bestStartHr) / 24) * 100}%`,
              top: 0,
              bottom: 0,
              borderTop: `3px solid ${CHART_COLORS.primary}`,
              borderBottom: `3px solid ${CHART_COLORS.primary}`,
              pointerEvents: 'none',
            }}
          />
        )}
      </Box>

      <Box
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
        }}
      >
        {hours.map((hour) => (
          <Tooltip key={hour.hour} title={t('forecastViews.hourTooltip', { hour: hour.hour, score: hour.score })}>
            <Box
              component="button"
              type="button"
              aria-label={t('forecastViews.hourAria', { hour: hour.hour })}
              sx={{
                flex: 1,
                minWidth: 0,
                cursor: 'pointer',
                border: 0,
                p: 0,
                m: 0,
                background: 'transparent',
              }}
              onClick={(event) => handleClick(event, hour)}
            />
          </Tooltip>
        ))}
      </Box>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { p: 2, minWidth: 220, borderRadius: 2 } } }}
      >
        {!!selectedHour && (
          <Stack spacing={0.75}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {selectedHour.hour}
            </Typography>
            <Divider />
            <Stack direction="row" spacing={1} sx={{
              alignItems: "center"
            }}>
              <ThermostatIcon fontSize="small" sx={{ color: WEATHER_METRIC_COLORS.temperature }} />
              <Typography variant="body2">{Math.round(selectedHour.temperature)}°C</Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{
              alignItems: "center"
            }}>
              <AirIcon fontSize="small" sx={{ color: WEATHER_METRIC_COLORS.wind }} />
              <Typography variant="body2">{Math.round(selectedHour.windSpeed)} km/h</Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{
              alignItems: "center"
            }}>
              <WaterDropIcon fontSize="small" sx={{ color: WEATHER_METRIC_COLORS.precipitation }} />
              <Typography variant="body2">{selectedHour.precipitation} mm</Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{
              alignItems: "center"
            }}>
              <WeatherConditionIcon kind="sunny" size={16} alt="" />
              <Typography variant="body2">{t('forecastViews.score', { score: selectedHour.score })}</Typography>
            </Stack>
            {!!selectedHour.sunrise && (
              <Stack direction="row" spacing={1} sx={{
                alignItems: "center"
              }}>
                <LightModeIcon fontSize="small" sx={{ color: WEATHER_METRIC_COLORS.sun }} />
                <Typography variant="body2">{t('forecastViews.sunrise')}</Typography>
                <Typography variant="body2" sx={{ ml: 'auto', fontWeight: 600 }}>
                  {selectedHour.sunrise}
                </Typography>
              </Stack>
            )}
            {!!selectedHour.sunset && (
              <Stack direction="row" spacing={1} sx={{
                alignItems: "center"
              }}>
                <BedtimeIcon fontSize="small" sx={{ color: WEATHER_METRIC_COLORS.wind }} />
                <Typography variant="body2">{t('forecastViews.sunset')}</Typography>
                <Typography variant="body2" sx={{ ml: 'auto', fontWeight: 600 }}>
                  {selectedHour.sunset}
                </Typography>
              </Stack>
            )}
          </Stack>
        )}
      </Popover>
    </Box>
  );
}

function DayGradientRow({ day }: { day: GradientDay }) {
  const t = weatherMessages.useT();
  const today = isToday(day.date);
  const dayCyclist = getCyclistForDay(day.weatherCode, day.windSpeedMax, day.tempMax);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        py: 1,
        px: 1.5,
        borderRadius: 1.5,
        bgcolor: today ? alphaColor(CHART_COLORS.primary, 0.08) : alphaColor(CHART_COLORS.tooltipText, 0.02),
        border: today ? `1px solid ${alphaColor(CHART_COLORS.primary, 0.3)}` : '1px solid transparent',
      }}
    >
      <Typography
        variant="body2"
        sx={{
          width: 72,
          fontWeight: today ? 700 : 600,
          color: today ? CHART_COLORS.primary : 'text.secondary',
          fontSize: '0.85rem',
        }}
      >
        {today ? t('forecastViews.today') : formatDayName(day.date)}
      </Typography>

      <Box
        component="img"
        src={getWeatherIllustrationPath(dayCyclist)}
        alt={t('forecastViews.dayConditions', { cyclist: dayCyclist })}
        sx={{
          width: 36,
          height: 30,
          objectFit: 'cover',
          objectPosition: 'center',
          borderRadius: 0.75,
          flexShrink: 0,
          border: `1px solid ${alphaColor(CHART_COLORS.primary, 0.14)}`,
        }}
      />

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3, width: 70 }}>
        <Typography
          variant="body2"
          sx={{ color: WEATHER_METRIC_COLORS.wind, fontWeight: 600, fontSize: '0.8rem' }}
        >
          {Math.round(day.tempMin)}°
        </Typography>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
            fontSize: '0.75rem'
          }}>
          /
        </Typography>
        <Typography
          variant="body2"
          sx={{ color: WEATHER_METRIC_COLORS.temperature, fontWeight: 600, fontSize: '0.8rem' }}
        >
          {Math.round(day.tempMax)}°
        </Typography>
      </Box>

      <Box sx={{ flex: 1, position: 'relative' }}>
        <GradientStrip
          hours={day.hourlyScores}
          bestStart={day.bestWindowStart}
          bestEnd={day.bestWindowEnd}
        />
      </Box>

      {!!day.bestWindowStart && (
        <Tooltip
          title={t('forecastViews.bestWindowTooltip', {
            start: day.bestWindowStart,
            end: day.bestWindowEnd ?? '',
            score: day.bestWindowScore,
          })}
        >
          <Chip
            icon={<DirectionsBikeIcon sx={{ fontSize: 14 }} />}
            label={day.bestWindowStart}
            size="small"
            sx={{
              height: 26,
              fontSize: '0.75rem',
              bgcolor: alphaColor(CHART_COLORS.secondary, 0.15),
              color: CHART_COLORS.secondary,
              border: `1px solid ${alphaColor(CHART_COLORS.secondary, 0.3)}`,
              '& .MuiChip-icon': { color: CHART_COLORS.secondary },
            }}
          />
        </Tooltip>
      )}
    </Box>
  );
}

export default function WeatherForecastViews({
  gradient,
  view,
  onViewChange,
}: WeatherForecastViewsProps) {
  const t = weatherMessages.useT();
  const current = gradient.current;
  const todayData = getTodayData(gradient.days);
  const scoreColor = getScoreColor(current.outdoorScore);

  return (
    <>
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              fontWeight: 500
            }}>
            {t('forecastViews.outdoorScore')}
          </Typography>
          <Typography variant="body2" sx={{ color: scoreColor, fontWeight: 700 }}>
            {getScoreLabel(current.outdoorScore)}
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={current.outdoorScore}
          aria-label={t('forecastViews.outdoorScore')}
          sx={{
            height: 8,
            borderRadius: 4,
            bgcolor: CHART_COLORS.surface,
            '& .MuiLinearProgress-bar': { bgcolor: scoreColor, borderRadius: 4 },
          }}
        />
      </Box>

      {!!todayData?.bestWindowStart && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            mb: 2,
            p: 1.5,
            borderRadius: 2,
            bgcolor: alphaColor(CHART_COLORS.secondary, 0.08),
            border: `1px solid ${alphaColor(CHART_COLORS.secondary, 0.2)}`,
          }}
        >
          <DirectionsBikeIcon sx={{ color: CHART_COLORS.secondary, fontSize: 28 }} />
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, color: CHART_COLORS.secondary }}>
              {t('forecastViews.bestRideToday')}
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600 }}>
              {todayData.bestWindowStart} – {todayData.bestWindowEnd}
              <Typography component="span" variant="body2" sx={{ ml: 1, color: 'text.secondary' }}>
                ({todayData.bestWindowScore}/100)
              </Typography>
            </Typography>
          </Box>
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 0.75, mb: 1.5 }}>
        <Button
          size="medium"
          variant={view === 'today' ? 'contained' : 'text'}
          onClick={() => onViewChange('today')}
          sx={{
            flex: 1,
            textTransform: 'none',
            fontSize: '0.9rem',
            fontWeight: 700,
            py: 0.75,
            bgcolor: view === 'today' ? alphaColor(CHART_COLORS.primary, 0.15) : 'transparent',
            color: view === 'today' ? CHART_COLORS.primary : 'text.secondary',
            '&:hover': { bgcolor: alphaColor(CHART_COLORS.primary, 0.1) },
          }}
        >
          {t('forecastViews.today')}
        </Button>
        <Button
          size="medium"
          variant={view === 'week' ? 'contained' : 'text'}
          onClick={() => onViewChange('week')}
          sx={{
            flex: 1,
            textTransform: 'none',
            fontSize: '0.9rem',
            fontWeight: 700,
            py: 0.75,
            bgcolor: view === 'week' ? alphaColor(CHART_COLORS.primary, 0.15) : 'transparent',
            color: view === 'week' ? CHART_COLORS.primary : 'text.secondary',
            '&:hover': { bgcolor: alphaColor(CHART_COLORS.primary, 0.1) },
          }}
        >
          {t('forecastViews.week')}
        </Button>
      </Box>

      {view === 'today' && !!todayData && (
        <Box>
          <GradientStrip
            hours={todayData.hourlyScores}
            bestStart={todayData.bestWindowStart}
            bestEnd={todayData.bestWindowEnd}
          />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.75 }}>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                fontSize: '0.8rem'
              }}>
              06:00
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                fontSize: '0.8rem'
              }}>
              12:00
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                fontSize: '0.8rem'
              }}>
              18:00
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                fontSize: '0.8rem'
              }}>
              00:00
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} sx={{ mt: 1, justifyContent: 'center' }}>
            {WEATHER_SCORE_LEGEND.map(({ color, label }) => (
              <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: color,
                    border: `1px solid ${CHART_COLORS.grid}`,
                  }}
                />
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                    fontSize: '0.8rem'
                  }}>
                  {label}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}

      {view === 'week' && (
        <Stack spacing={0.75}>
          {gradient.days.map((day) => (
            <DayGradientRow key={day.date} day={day} />
          ))}
        </Stack>
      )}

      {current.warnings.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          {current.warnings.map((warning) => (
            <Typography
              key={warning}
              variant="body2"
              sx={{ display: 'block', color: STATUS_COLORS.warning, fontSize: '0.8rem' }}
            >
              ⚠ {warning}
            </Typography>
          ))}
        </Box>
      )}
    </>
  );
}
