import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AirIcon from '@mui/icons-material/Air';
import OpacityIcon from '@mui/icons-material/Opacity';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import { Box, Slider, Stack, TextField, Typography } from '@mui/material';

import { weatherMessages } from '@/components/weather/messages';

interface WeatherAlgorithmPanelProps {
  profile: {
    rideWindowStartHour: number;
    rideWindowEndHour: number;
    idealTemperatureMin: number;
    idealTemperatureMax: number;
    acceptableTemperatureMin: number;
    acceptableTemperatureMax: number;
    comfortableWindMax: number;
    riskyWindMax: number;
    drizzleMmMax: number;
    rainMmMax: number;
    temperatureWeight: number;
    windWeight: number;
    precipitationWeight: number;
    conditionWeight: number;
  };
  onChange: (key: keyof WeatherAlgorithmPanelProps['profile'], value: number) => void;
}

/** Quiet group: neutral overline over its fields, no accent bar or card. */
function GroupCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}>
      <Typography component="legend" variant="overline" sx={{ color: 'text.secondary', display: 'block', mb: 1, p: 0 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function CompactNumberField({
  label,
  value,
  onChange,
  adornment,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  adornment?: string;
}) {
  return (
    <TextField
      size="small"
      label={label}
      type="number"
      value={value}
      onChange={(e) => {
        const n = Number(e.target.value);
        if (!Number.isNaN(n)) onChange(n);
      }}
      slotProps={{
        input: {
          endAdornment: adornment ? (
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
                ml: 0.5
              }}>
              {adornment}
            </Typography>
          ) : undefined,
        },
        inputLabel: { sx: { fontSize: '0.75rem' } },
      }}
      sx={{
        '& .MuiInputBase-root': {
          borderRadius: 2,
          fontSize: '0.85rem',
        },
      }}
    />
  );
}

function WeightSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
          {value}
        </Typography>
      </Box>
      <Slider size="small" aria-label={label} min={0} max={100} step={5} value={value} onChange={(_, v) => onChange(v as number)} />
    </Box>
  );
}

export default function WeatherAlgorithmPanel({ profile, onChange }: WeatherAlgorithmPanelProps) {
  const t = weatherMessages.useT();
  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } }}>
      <GroupCard title={t('algorithmPanel.rideWindow')}>
        <Stack direction="row" spacing={1} sx={{
          alignItems: "center"
        }}>
          <AccessTimeIcon sx={{ color: 'text.secondary', fontSize: 18 }} />
          <CompactNumberField
            label={t('algorithmPanel.start')}
            value={profile.rideWindowStartHour}
            onChange={(v) => onChange('rideWindowStartHour', v)}
          />
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              px: 0.25
            }}>
            –
          </Typography>
          <CompactNumberField
            label={t('algorithmPanel.end')}
            value={profile.rideWindowEndHour}
            onChange={(v) => onChange('rideWindowEndHour', v)}
          />
        </Stack>
      </GroupCard>

      <GroupCard title={t('algorithmPanel.temperature')}>
        <Stack spacing={1}>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <ThermostatIcon sx={{ color: 'text.secondary', fontSize: 18 }} />
            <CompactNumberField
              label={t('algorithmPanel.idealMin')}
              value={profile.idealTemperatureMin}
              onChange={(v) => onChange('idealTemperatureMin', v)}
              adornment="°C"
            />
            <CompactNumberField
              label={t('algorithmPanel.idealMax')}
              value={profile.idealTemperatureMax}
              onChange={(v) => onChange('idealTemperatureMax', v)}
              adornment="°C"
            />
          </Stack>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <Box sx={{ width: 18 }} />
            <CompactNumberField
              label={t('algorithmPanel.acceptableMin')}
              value={profile.acceptableTemperatureMin}
              onChange={(v) => onChange('acceptableTemperatureMin', v)}
              adornment="°C"
            />
            <CompactNumberField
              label={t('algorithmPanel.acceptableMax')}
              value={profile.acceptableTemperatureMax}
              onChange={(v) => onChange('acceptableTemperatureMax', v)}
              adornment="°C"
            />
          </Stack>
        </Stack>
      </GroupCard>

      <GroupCard title={t('algorithmPanel.windAndPrecipitation')}>
        <Stack spacing={1}>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <AirIcon sx={{ color: 'text.secondary', fontSize: 18 }} />
            <CompactNumberField
              label={t('algorithmPanel.comfortable')}
              value={profile.comfortableWindMax}
              onChange={(v) => onChange('comfortableWindMax', v)}
              adornment="km/h"
            />
            <CompactNumberField
              label={t('algorithmPanel.risky')}
              value={profile.riskyWindMax}
              onChange={(v) => onChange('riskyWindMax', v)}
              adornment="km/h"
            />
          </Stack>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <OpacityIcon sx={{ color: 'text.secondary', fontSize: 18 }} />
            <CompactNumberField
              label={t('algorithmPanel.maxDrizzle')}
              value={profile.drizzleMmMax}
              onChange={(v) => onChange('drizzleMmMax', v)}
              adornment="mm"
            />
            <CompactNumberField
              label={t('algorithmPanel.maxRain')}
              value={profile.rainMmMax}
              onChange={(v) => onChange('rainMmMax', v)}
              adornment="mm"
            />
          </Stack>
        </Stack>
      </GroupCard>

      <GroupCard title={t('algorithmPanel.weightsTitle')}>
        <Stack spacing={0.75}>
          <WeightSlider
            label={t('algorithmPanel.weightTemperature')}
            value={profile.temperatureWeight}
            onChange={(v) => onChange('temperatureWeight', v)}
          />
          <WeightSlider
            label={t('algorithmPanel.weightWind')}
            value={profile.windWeight}
            onChange={(v) => onChange('windWeight', v)}
          />
          <WeightSlider
            label={t('algorithmPanel.weightPrecipitation')}
            value={profile.precipitationWeight}
            onChange={(v) => onChange('precipitationWeight', v)}
          />
          <WeightSlider
            label={t('algorithmPanel.weightCondition')}
            value={profile.conditionWeight}
            onChange={(v) => onChange('conditionWeight', v)}
          />
        </Stack>
      </GroupCard>
    </Box>
  );
}
