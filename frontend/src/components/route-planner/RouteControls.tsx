import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweepOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import UndoIcon from '@mui/icons-material/Undo';
import { Box, Button, CircularProgress, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';

import SettingsSection from '@/components/settings/SettingsSection';

import { formatRoutingProfile, routePlannerControlsMessages } from './messages';

import type { MapTileVariant } from '../../constants/mapTiles';
import type { GeneratedRouteStyle, RoutePlanningPreferences, RoutePreview } from '../../types/route';

export interface RouteControlsProps {
  routeName: string;
  routeDesc: string;
  mapVariant: MapTileVariant;
  showWeather: boolean;
  showCycleRoutes: boolean;
  routingPreferences: RoutePlanningPreferences;
  routePreview: RoutePreview | null;
  generatorDistanceKm: number;
  generatorStyle: GeneratedRouteStyle;
  generatorVariationLevel: number;
  isGenerating: boolean;
  isRouting: boolean;
  waypointCount: number;
  createRoutePending: boolean;
  generationInfo: { strategy: string } | null;
  generationError: string | null;
  defaultGeneratorDistanceKm: number;
  defaultGeneratorVariation: number;
  onRouteNameChange: (value: string) => void;
  onRouteDescChange: (value: string) => void;
  onMapVariantChange: (value: MapTileVariant) => void;
  onShowWeatherChange: (value: boolean) => void;
  onShowCycleRoutesChange: (value: boolean) => void;
  onRoutingPreferencesChange: (updater: (prev: RoutePlanningPreferences) => RoutePlanningPreferences) => void;
  onGeneratorDistanceKmChange: (value: number) => void;
  onGeneratorStyleChange: (value: GeneratedRouteStyle) => void;
  onGeneratorVariationLevelChange: (value: number) => void;
  onGenerateFromHistory: () => void;
  onUndo: () => void;
  onClear: () => void;
  onSave: () => void;
}

export default function RouteControls({
  routeName,
  routeDesc,
  mapVariant,
  showWeather,
  showCycleRoutes,
  routingPreferences,
  routePreview,
  generatorDistanceKm,
  generatorStyle,
  generatorVariationLevel,
  isGenerating,
  isRouting,
  waypointCount,
  createRoutePending,
  generationInfo,
  generationError,
  defaultGeneratorDistanceKm,
  defaultGeneratorVariation,
  onRouteNameChange,
  onRouteDescChange,
  onMapVariantChange,
  onShowWeatherChange,
  onShowCycleRoutesChange,
  onRoutingPreferencesChange,
  onGeneratorDistanceKmChange,
  onGeneratorStyleChange,
  onGeneratorVariationLevelChange,
  onGenerateFromHistory,
  onUndo,
  onClear,
  onSave,
}: RouteControlsProps) {
  const t = routePlannerControlsMessages.useT();
  const select = (label: string, value: string, onChange: (value: string) => void, options: Array<[string, string]>) => (
    <TextField select size="small" label={label} value={value} onChange={(event) => onChange(event.target.value)} fullWidth>
      {options.map(([optionValue, optionLabel]) => <MenuItem key={optionValue} value={optionValue}>{optionLabel}</MenuItem>)}
    </TextField>
  );
  const setPreference = <K extends keyof RoutePlanningPreferences>(key: K) => (value: string) =>
    onRoutingPreferencesChange((current) => ({ ...current, [key]: value as RoutePlanningPreferences[K] }));
  const affinityOptions: Array<[string, string]> = [
    ['off', t('controls.affinityOff')], ['prefer', t('controls.affinityPrefer')], ['strong', t('controls.affinityStrong')],
  ];
  const plannerCaption = [
    t('controls.cyclingPlannerChip'),
    mapVariant === 'cycling' ? t('controls.cyclingLayerChip') : t('controls.osmLayerChip'),
    routePreview?.profile ? formatRoutingProfile(routePreview.profile, t) : null,
  ].filter(Boolean).join(' · ');
  const grid = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mt: 2 } as const;

  return (
    <Stack spacing={3.5}>
      <SettingsSection level="h2" title={t('controls.generatorTitle')} description={t('controls.generatorHint')}>
        <Box sx={grid}>
          <TextField
            size="small"
            type="number"
            label={t('controls.generatorDistanceLabel')}
            value={generatorDistanceKm}
            onChange={(event) => onGeneratorDistanceKmChange(Number(event.target.value) || defaultGeneratorDistanceKm)}
            slotProps={{ htmlInput: { min: 20, max: 220, step: 5 } }}
          />
          {select(t('controls.generatorStyleLabel'), generatorStyle, (value) => onGeneratorStyleChange(value as GeneratedRouteStyle), [
            ['balanced', t('controls.styleBalanced')], ['longer', t('controls.styleLonger')],
            ['harder', t('controls.styleHarder')], ['easier', t('controls.styleEasier')],
          ])}
          <TextField
            size="small"
            type="number"
            label={t('controls.generatorVariationLabel')}
            value={generatorVariationLevel}
            onChange={(event) => onGeneratorVariationLevelChange(Number(event.target.value) || defaultGeneratorVariation)}
            slotProps={{ htmlInput: { min: 5, max: 95, step: 5 } }}
          />
        </Box>
        <Button
          variant="contained"
          startIcon={isGenerating ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeOutlinedIcon />}
          onClick={onGenerateFromHistory}
          disabled={isGenerating}
          sx={{ mt: 2 }}
        >
          {isGenerating ? t('controls.generating') : t('controls.generateButton')}
        </Button>
        {generationInfo ? (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>{generationInfo.strategy}</Typography>
        ) : null}
        {generationError ? (
          <Typography role="alert" variant="body2" sx={{ color: 'error.main', mt: 1.5 }}>{generationError}</Typography>
        ) : null}
      </SettingsSection>

      <SettingsSection level="h2" title={t('controls.preferencesTitle')} description={plannerCaption}>
        <Box sx={grid}>
          {select(t('controls.mapLayerLabel'), mapVariant, (value) => onMapVariantChange(value as MapTileVariant), [
            ['standard', t('controls.mapLayerStandard')], ['cycling', t('controls.mapLayerCycling')],
          ])}
          {select(t('controls.trafficLabel'), routingPreferences.trafficPreference, setPreference('trafficPreference'), [
            ['quieter', t('controls.trafficQuieter')], ['balanced', t('controls.trafficBalanced')], ['direct', t('controls.trafficDirect')],
          ])}
          {select(t('controls.surfaceLabel'), routingPreferences.surfacePreference, setPreference('surfacePreference'), [
            ['asphalt', t('controls.surfaceAsphalt')], ['balanced', t('controls.surfaceBalanced')], ['gravel', t('controls.surfaceGravel')],
          ])}
          {select(t('controls.distanceLabel'), routingPreferences.distancePreference, setPreference('distancePreference'), [
            ['shortest', t('controls.distanceShortest')], ['balanced', t('controls.distanceBalanced')], ['longer', t('controls.distanceLonger')],
          ])}
          {select(t('controls.climbLabel'), routingPreferences.climbPreference, setPreference('climbPreference'), [
            ['flatter', t('controls.climbFlatter')], ['balanced', t('controls.climbBalanced')], ['hillier', t('controls.climbHillier')],
          ])}
          {select(t('controls.familiarRoadsLabel'), routingPreferences.familiarRoadsPreference, setPreference('familiarRoadsPreference'), affinityOptions)}
          {select(t('controls.cycleRoutesLabel'), routingPreferences.cycleRoutePreference, setPreference('cycleRoutePreference'), affinityOptions)}
        </Box>
        <FormControlLabel
          sx={{ mt: 1 }}
          control={<Switch checked={showWeather} onChange={(event) => onShowWeatherChange(event.target.checked)} />}
          label={<Typography variant="body2">{t('controls.showWeatherLabel')}</Typography>}
        />
        <FormControlLabel
          control={<Switch checked={showCycleRoutes} onChange={(event) => onShowCycleRoutesChange(event.target.checked)} />}
          label={<Typography variant="body2">{t('controls.showCycleRoutesLabel')}</Typography>}
        />
      </SettingsSection>

      <SettingsSection level="h2" title={t('controls.newRouteTitle')} description={t('controls.clickHint')}>
        <Stack spacing={1.5}>
          <TextField
            size="small"
            label={t('controls.routeNameLabel')}
            value={routeName}
            onChange={(e) => onRouteNameChange(e.target.value)}
            fullWidth
          />
          <TextField
            size="small"
            label={t('controls.routeDescLabel')}
            value={routeDesc}
            onChange={(e) => onRouteDescChange(e.target.value)}
            fullWidth
            multiline
            maxRows={2}
          />
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: 'center' }}>
          <Button size="small" startIcon={<UndoIcon />} onClick={onUndo} disabled={waypointCount === 0}>
            {t('controls.undo')}
          </Button>
          <Button size="small" startIcon={<DeleteSweepIcon />} onClick={onClear} disabled={waypointCount === 0}>
            {t('controls.clear')}
          </Button>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="outlined"
            startIcon={isRouting ? <CircularProgress size={14} color="inherit" /> : <SaveOutlinedIcon />}
            onClick={onSave}
            disabled={!routeName.trim() || waypointCount < 2 || createRoutePending}
          >
            {t('controls.save')}
          </Button>
        </Stack>
      </SettingsSection>
    </Stack>
  );
}
