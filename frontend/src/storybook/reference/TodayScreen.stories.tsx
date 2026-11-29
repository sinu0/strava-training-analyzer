import BedOutlinedIcon from '@mui/icons-material/BedOutlined';
import EastRoundedIcon from '@mui/icons-material/EastRounded';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import FilterDramaOutlinedIcon from '@mui/icons-material/FilterDramaOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import WbCloudyOutlinedIcon from '@mui/icons-material/WbCloudyOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';

import LightweightRoutePreview from '@/components/activity/LightweightRoutePreview';
import AppLayout from '@/components/layout/AppLayout';
import TodayView from '@/features/today/TodayView';
import type { TodayViewModel } from '@/features/today/types';
import { demoPolyline } from '@/storybook/fixtures/activity';
import { CheckInScale, Panel, ProgressTrack, RoundAction, type PowerProfileSegment } from '@/ui';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The Today template in the real app shell, at the mockup viewport. `Gaps` is the overlay target
 * (`docs/design/redesign/today-mix-1-2.webp`: after a break, no score, no plan); `Full` carries the data of
 * `today-full.webp` (score, recommendation, filled check-in, load, next workout, weather).
 */
const meta = {
  title: 'Reference/Screens/Today',
  parameters: { layout: 'fullscreen', route: '/' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const MIX: MockupCrop = { src: 'redesign/today-mix-1-2.webp', rect: [0, 0, 1586, 992] };
const FULL: MockupCrop = { src: 'redesign/today-full.webp', rect: [0, 0, 1586, 992] };
const BACKDROP = '/illustrations/v4/hero-today-road.webp';

const SWEET_SPOT: PowerProfileSegment[] = [
  { durationSec: 300, level: 0.25, zone: 'Z1' }, { durationSec: 300, level: 0.4, zone: 'Z2' }, { durationSec: 900, level: 0.95, zone: 'Z3' },
  { durationSec: 300, level: 0.4, zone: 'Z2' }, { durationSec: 900, level: 0.95, zone: 'Z3' }, { durationSec: 300, level: 0.4, zone: 'Z2' },
  { durationSec: 300, level: 0.25, zone: 'Z1' },
];

function CheckInPreview({ filled }: { filled: boolean }) {
  const [values, setValues] = useState<Record<string, number | null>>(filled ? { Sen: 4, Nogi: 4, Motywacja: 4, 'Bolesność mięśni': 2 } : {});
  return (
    <Panel variant="default" icon={<MonitorHeartOutlinedIcon />} title="Poranny check-in" description="Jak się dziś czujesz?"
      action={<Typography variant="body2">1 – słabo … 5 – świetnie</Typography>}>
      <Stack divider={<Divider />} sx={{ mt: 1 }}>
        {['Sen', 'Nogi', 'Motywacja', 'Bolesność mięśni'].map((label) => (
          <Box key={label} sx={{ py: 0.75 }}>
            <CheckInScale label={label} value={values[label] ?? null} onChange={(v) => setValues((prev) => ({ ...prev, [label]: v }))} />
          </Box>
        ))}
      </Stack>
      <Button variant="outlined" disabled={!Object.keys(values).length} sx={{ mt: 2 }}>Zapisz check-in</Button>
    </Panel>
  );
}

const base: Omit<TodayViewModel, 'readiness' | 'recommendation' | 'load' | 'nextWorkout' | 'weather' | 'list'> = {
  dateLabel: 'Środa, 11 listopada',
  title: 'Dzisiaj',
  lead: 'Sprawdź gotowość, uzupełnij check-in i zobacz rekomendację na dziś.',
  backdrop: BACKDROP,
  state: {
    title: 'Stan treningowy',
    description: 'Tętno, odczucia (RPE, check-in) i forma.',
    figures: [
      { key: 'hr', label: 'Tętno przy mocy', value: '−0,7', unit: 'bpm', hint: 'Stan z 6.09.2026' },
      { key: 'rpe', label: 'RPE vs oczekiwane', value: '—' },
      { key: 'form', label: 'Forma', value: '+2,0%' },
      { key: 'checkin', label: 'Check-in', value: '+0,6' },
    ],
    verdict: { label: 'Stabilnie', tone: 'neutral' },
    trend: [40, 46, 44, 52, 47, 43, 49, 58, 55, 48, 52, 60, 66, 58, 52, 56, 61, 54, 49, 53, 47, 44],
    trendLabel: 'Obciążenie z ostatnich 8 tygodni',
  },
  lastRide: {
    eyebrow: 'Ostatni trening',
    title: 'Morning Ride',
    figures: [
      { key: 'distance', label: 'Dystans', value: '34,4', unit: 'km' },
      { key: 'elevation', label: 'Przewyższenie', value: '480', unit: 'm' },
      { key: 'time', label: 'Czas jazdy', value: '1 h 37', unit: 'min' },
    ],
    details: { label: 'Zobacz szczegóły', to: '/activities/1' },
  },
  forecast: null,
};

const GAPS: TodayViewModel = {
  ...base,
  readiness: { label: 'Gotowość', score: null, emptyLabel: 'Brak oceny' },
  recommendation: {
    eyebrow: 'Rekomendacja dnia',
    title: 'Ustaw dostępność',
    body: 'Brakuje informacji o dostępnym czasie, aby dobrać optymalny trening.',
    primary: { label: 'Ustal czas jazdy', to: '/plan' },
  },
  list: [
    { key: 'recovery', icon: <BedOutlinedIcon />, label: 'Regeneracja', value: <Box sx={{ width: 250 }}><Typography variant="body2">Brak oceny</Typography><ProgressTrack value={0} ariaLabel="Regeneracja" /></Box> },
    { key: 'load', icon: <LayersOutlinedIcon />, label: 'Obciążenie', value: <Box sx={{ width: 250 }}><Typography variant="body2">7/42 dni</Typography><ProgressTrack value={17} ariaLabel="Obciążenie" /></Box> },
    { key: 'next', icon: <EventNoteOutlinedIcon />, label: 'Następny trening', value: <Typography variant="body2">Brak zaplanowanej sesji.</Typography> },
    { key: 'weather', icon: <FilterDramaOutlinedIcon />, label: 'Pogoda treningowa', description: 'Sprawdź okno pogodowe, wiatr i opady.', value: <RoundAction variant="outline" size="md" aria-label="Otwórz pogodę" icon={<EastRoundedIcon />} /> },
  ],
  load: null,
  nextWorkout: null,
  weather: null,
};

const FULL_MODEL: TodayViewModel = {
  ...base,
  lead: 'Dobra gotowość. Zaplanowany trening wpisuje się w plan.',
  readiness: { label: 'Gotowość', score: 78, emptyLabel: 'Brak oceny', verdict: { label: 'Dobra', tone: 'success' } },
  recommendation: {
    eyebrow: 'Rekomendacja dnia',
    title: 'Tempo 2×20',
    body: 'Dwie dłuższe powtórzenia w strefie tempo.',
    facts: [
      { key: 'time', label: 'Czas', value: '75', unit: 'min' },
      { key: 'tss', label: 'Obciążenie', value: '80', unit: 'TSS' },
      { key: 'if', label: 'Intensywność', value: '0,78', unit: 'IF' },
    ],
    profile: SWEET_SPOT,
    profileLabel: 'Tempo 2×20, 75 min',
    primary: { label: 'Uruchom na trenażerze', to: '/workout' },
    secondary: { label: 'Zaplanuj inaczej', to: '/plan' },
  },
  list: GAPS.list.slice(0, 2),
  load: {
    title: 'Forma i obciążenie',
    verdict: { label: 'Produktywny', tone: 'success' },
    figures: [
      { key: 'ctl', label: 'CTL', value: '73', delta: '+6', deltaTone: 'success' },
      { key: 'atl', label: 'ATL', value: '82', delta: '+12', deltaTone: 'primary' },
      { key: 'tsb', label: 'TSB', value: '−9' },
    ],
  },
  nextWorkout: { title: 'Następny trening', date: 'Czwartek, 12.11', name: 'Sweet Spot 3×15', meta: '90 min  •  105 TSS  •  0,88 IF', profile: SWEET_SPOT, to: '/plan' },
  weather: {
    title: 'Pogoda treningowa',
    windowLabel: 'Najlepsze okno',
    window: '10:00–14:00',
    summary: '12–15 °C · wiatr 9 km/h NW · bez opadów',
    hours: [
      { hour: '08:00', icon: <WbCloudyOutlinedIcon />, value: '9°', ariaLabel: '08:00, pochmurno, 9°' },
      { hour: '10:00', icon: <WbSunnyOutlinedIcon />, value: '12°', selected: true, ariaLabel: '10:00, słonecznie, 12°' },
      { hour: '12:00', icon: <WbSunnyOutlinedIcon />, value: '14°', ariaLabel: '12:00, słonecznie, 14°' },
      { hour: '14:00', icon: <WbCloudyOutlinedIcon />, value: '15°', ariaLabel: '14:00, pochmurno, 15°' },
      { hour: '16:00', icon: <WbCloudyOutlinedIcon />, value: '13°', ariaLabel: '16:00, pochmurno, 13°' },
    ],
  },
};

function Screen({ model, filled }: { model: TodayViewModel; filled: boolean }) {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={(
          <TodayView model={model} checkIn={<CheckInPreview filled={filled} />}
            route={<LightweightRoutePreview activityName="Morning Ride" summaryPolyline={demoPolyline} height={200} />} />
        )} />
      </Route>
    </Routes>
  );
}

export const Gaps: Story = { parameters: { mockup: MIX }, render: () => <Screen model={GAPS} filled={false} /> };

export const Full: Story = { parameters: { mockup: FULL }, render: () => <Screen model={FULL_MODEL} filled /> };
