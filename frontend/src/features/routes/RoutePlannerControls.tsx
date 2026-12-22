import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import { Alert, Box, Button, CircularProgress, FormControlLabel, MenuItem, Switch, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import NumberField from '@/components/common/NumberField';
import type { MapTileVariant } from '@/constants/mapTiles';
import { routePlannerControlsMessages } from '@/features/routes/messages';
import type { GeneratedRouteStyle, RoutePlanningPreferences } from '@/types/route';
import { Panel } from '@/ui';

import { plannerCaption } from './routePlannerModel';

import type { RoutePlanner } from './useRoutePlannerState';

const GRID = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mt: 2 } as const;

function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]>;
}) {
  return (
    <TextField select size="small" label={label} value={value} onChange={(event) => onChange(event.target.value)} fullWidth>
      {options.map(([optionValue, optionLabel]) => <MenuItem key={optionValue} value={optionValue}>{optionLabel}</MenuItem>)}
    </TextField>
  );
}

export type RouteGeneratorPanelProps = Pick<RoutePlanner,
  'generatorDistanceKm' | 'generatorStyle' | 'generatorVariationLevel' | 'generatorElevationM' | 'isGenerating' | 'generationInfo' | 'generationError'
  | 'setGeneratorDistanceKm' | 'setGeneratorStyle'
  | 'setGeneratorVariationLevel' | 'setGeneratorElevationM' | 'handleGenerateFromHistory'>;

/** Loop generator from history: target distance, style, randomness, optional target elevation; the screen's one filled button. */
export function RouteGeneratorPanel(p: RouteGeneratorPanelProps) {
  const t = routePlannerControlsMessages.useT();
  const [usable, setUsable] = useState({ distance: true, variation: true });
  return (
    <Panel title={t('controls.generatorTitle')} description={t('controls.generatorHint')} icon={<AutoAwesomeOutlinedIcon />} iconTone="primary">
      <Box sx={GRID}>
        <NumberField size="small" label={t('controls.generatorDistanceLabel')} value={p.generatorDistanceKm} min={20} max={220} step={5}
          onChange={(value) => { setUsable((now) => ({ ...now, distance: value != null })); if (value != null) p.setGeneratorDistanceKm(value); }} />
        <Select label={t('controls.generatorStyleLabel')} value={p.generatorStyle} onChange={(value) => p.setGeneratorStyle(value as GeneratedRouteStyle)} options={[
          ['balanced', t('controls.styleBalanced')], ['longer', t('controls.styleLonger')],
          ['harder', t('controls.styleHarder')], ['easier', t('controls.styleEasier')],
        ]} />
        <NumberField size="small" label={t('controls.generatorVariationLabel')} value={p.generatorVariationLevel} min={5} max={95} step={5}
          onChange={(value) => { setUsable((now) => ({ ...now, variation: value != null })); if (value != null) p.setGeneratorVariationLevel(value); }} />
        <TextField size="small" type="number" label={t('controls.generatorElevationLabel')} value={p.generatorElevationM ?? ''}
          onChange={(event) => p.setGeneratorElevationM(event.target.value === '' ? null : Number(event.target.value))}
          slotProps={{ htmlInput: { min: 0, max: 5000, step: 50 } }} />
      </Box>
      <Button variant="contained" startIcon={p.isGenerating ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeOutlinedIcon />}
        onClick={p.handleGenerateFromHistory} disabled={p.isGenerating || !usable.distance || !usable.variation} sx={{ mt: 2 }}>
        {p.isGenerating ? t('controls.generating') : t('controls.generateButton')}
      </Button>
      {p.generationInfo ? <Typography variant="body2" sx={{ mt: 1.5 }}>{p.generationInfo.strategy}</Typography> : null}
      {p.generationError ? <Alert severity="error" sx={{ mt: 1.5 }}>{p.generationError}</Alert> : null}
    </Panel>
  );
}

export type RoutePreferencesPanelProps = Pick<RoutePlanner,
  'mapVariant' | 'showWeather' | 'showCycleRoutes' | 'routingPreferences' | 'routePreview'
  | 'setMapVariant' | 'setShowWeather' | 'setShowCycleRoutes' | 'setRoutingPreferences'>;

/** Map layer, routing preferences and the weather / cycle-route overlays. */
export function RoutePreferencesPanel(p: RoutePreferencesPanelProps) {
  const t = routePlannerControlsMessages.useT();
  const setPreference = <K extends keyof RoutePlanningPreferences>(key: K) => (value: string) =>
    p.setRoutingPreferences((current) => ({ ...current, [key]: value as RoutePlanningPreferences[K] }));
  const affinity: Array<[string, string]> = [
    ['off', t('controls.affinityOff')], ['prefer', t('controls.affinityPrefer')], ['strong', t('controls.affinityStrong')],
  ];
  const prefs = p.routingPreferences;
  return (
    <Panel title={t('controls.preferencesTitle')} description={plannerCaption(p.mapVariant, p.routePreview, t)} icon={<TuneRoundedIcon />} iconTone="primary">
      <Box sx={GRID}>
        <Select label={t('controls.mapLayerLabel')} value={p.mapVariant} onChange={(value) => p.setMapVariant(value as MapTileVariant)} options={[
          ['standard', t('controls.mapLayerStandard')], ['cycling', t('controls.mapLayerCycling')],
        ]} />
        <Select label={t('controls.trafficLabel')} value={prefs.trafficPreference} onChange={setPreference('trafficPreference')} options={[
          ['quieter', t('controls.trafficQuieter')], ['balanced', t('controls.trafficBalanced')], ['direct', t('controls.trafficDirect')],
        ]} />
        <Select label={t('controls.surfaceLabel')} value={prefs.surfacePreference} onChange={setPreference('surfacePreference')} options={[
          ['asphalt', t('controls.surfaceAsphalt')], ['balanced', t('controls.surfaceBalanced')], ['gravel', t('controls.surfaceGravel')],
        ]} />
        <Select label={t('controls.distanceLabel')} value={prefs.distancePreference} onChange={setPreference('distancePreference')} options={[
          ['shortest', t('controls.distanceShortest')], ['balanced', t('controls.distanceBalanced')], ['longer', t('controls.distanceLonger')],
        ]} />
        <Select label={t('controls.climbLabel')} value={prefs.climbPreference} onChange={setPreference('climbPreference')} options={[
          ['flatter', t('controls.climbFlatter')], ['balanced', t('controls.climbBalanced')], ['hillier', t('controls.climbHillier')],
        ]} />
        <Select label={t('controls.familiarRoadsLabel')} value={prefs.familiarRoadsPreference} onChange={setPreference('familiarRoadsPreference')} options={affinity} />
        <Select label={t('controls.cycleRoutesLabel')} value={prefs.cycleRoutePreference} onChange={setPreference('cycleRoutePreference')} options={affinity} />
      </Box>
      <FormControlLabel sx={{ mt: 1 }} control={<Switch checked={p.showWeather} onChange={(event) => p.setShowWeather(event.target.checked)} />}
        label={<Typography variant="body2">{t('controls.showWeatherLabel')}</Typography>} />
      <FormControlLabel control={<Switch checked={p.showCycleRoutes} onChange={(event) => p.setShowCycleRoutes(event.target.checked)} />}
        label={<Typography variant="body2">{t('controls.showCycleRoutesLabel')}</Typography>} />
    </Panel>
  );
}
