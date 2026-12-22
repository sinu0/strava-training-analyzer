import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AirIcon from '@mui/icons-material/Air';
import OpacityIcon from '@mui/icons-material/Opacity';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import { Box, FormControl, Slider, Stack, Typography } from '@mui/material';

import NumberField from '@/components/common/NumberField';
import { weatherMessages } from '@/features/weather/messages';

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
    <FormControl component="fieldset" fullWidth>
      <Typography component="legend" variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1.5, p: 0 }}>
        {title}
      </Typography>
      {children}
    </FormControl>
  );
}

function CompactNumberField({
  label,
  value,
  onChange,
  min,
  max,
  adornment,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  adornment?: string;
}) {
  return (
    <NumberField
      size="small"
      label={label}
      value={value}
      min={min}
      max={max}
      step="any"
      onChange={(typed) => { if (typed != null) onChange(typed); }}
      slotProps={{
        input: {
          endAdornment: adornment ? (
            <Typography variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
              {adornment}
            </Typography>
          ) : undefined,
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
        <Typography variant="subtitle2">
          {label}
        </Typography>
        <Typography variant="body2" color="text.secondary">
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
          <AccessTimeIcon color="action" fontSize="small" />
          <CompactNumberField
            label={t('algorithmPanel.start')}
            value={profile.rideWindowStartHour}
            min={0}
            max={24}
            onChange={(v) => onChange('rideWindowStartHour', v)}
          />
          <Typography variant="body2" color="text.secondary" sx={{ px: 0.25 }}>
            –
          </Typography>
          <CompactNumberField
            label={t('algorithmPanel.end')}
            value={profile.rideWindowEndHour}
            min={0}
            max={24}
            onChange={(v) => onChange('rideWindowEndHour', v)}
          />
        </Stack>
      </GroupCard>

      <GroupCard title={t('algorithmPanel.temperature')}>
        <Stack spacing={1}>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <ThermostatIcon color="action" fontSize="small" />
            <CompactNumberField
              label={t('algorithmPanel.idealMin')}
              value={profile.idealTemperatureMin}
              min={-30}
              max={50}
              onChange={(v) => onChange('idealTemperatureMin', v)}
              adornment="°C"
            />
            <CompactNumberField
              label={t('algorithmPanel.idealMax')}
              value={profile.idealTemperatureMax}
              min={-30}
              max={50}
              onChange={(v) => onChange('idealTemperatureMax', v)}
              adornment="°C"
            />
          </Stack>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <Box sx={{ width: 20 }} />
            <CompactNumberField
              label={t('algorithmPanel.acceptableMin')}
              value={profile.acceptableTemperatureMin}
              min={-30}
              max={50}
              onChange={(v) => onChange('acceptableTemperatureMin', v)}
              adornment="°C"
            />
            <CompactNumberField
              label={t('algorithmPanel.acceptableMax')}
              value={profile.acceptableTemperatureMax}
              min={-30}
              max={50}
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
            <AirIcon color="action" fontSize="small" />
            <CompactNumberField
              label={t('algorithmPanel.comfortable')}
              value={profile.comfortableWindMax}
              min={0}
              max={150}
              onChange={(v) => onChange('comfortableWindMax', v)}
              adornment="km/h"
            />
            <CompactNumberField
              label={t('algorithmPanel.risky')}
              value={profile.riskyWindMax}
              min={0}
              max={150}
              onChange={(v) => onChange('riskyWindMax', v)}
              adornment="km/h"
            />
          </Stack>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <OpacityIcon color="action" fontSize="small" />
            <CompactNumberField
              label={t('algorithmPanel.maxDrizzle')}
              value={profile.drizzleMmMax}
              min={0}
              max={50}
              onChange={(v) => onChange('drizzleMmMax', v)}
              adornment="mm"
            />
            <CompactNumberField
              label={t('algorithmPanel.maxRain')}
              value={profile.rainMmMax}
              min={0}
              max={50}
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
