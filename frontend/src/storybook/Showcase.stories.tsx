import AddIcon from '@mui/icons-material/Add';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import BarChartIcon from '@mui/icons-material/BarChart';
import BoltIcon from '@mui/icons-material/Bolt';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import HotelOutlinedIcon from '@mui/icons-material/HotelOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import PauseIcon from '@mui/icons-material/Pause';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlineOutlined';
import RemoveIcon from '@mui/icons-material/Remove';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { CTL_TREND, LOAD, RIDE, WORKOUT_PROFILE, noop } from '@/storybook/fixtures/ui';
import {
  BrandMark, ChartFrame, CheckInScale, EmptyValue, IconRail, LegendStat, Metric, PageHeader, PowerProfileThumb,
  Panel, ProfileBand, ProgressTrack, ReadinessGauge, RoundAction, SegmentedTabs, Sparkline, StatusList, StatusPill, StatusRow,
  useTokens,
} from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';

/** 12-column screen grid (single column below lg); cells take `span(n)`. */
const GRID = { display: 'grid', gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(12, minmax(0, 1fr))' } };
const span = (columns: number) => ({ minWidth: 0, gridColumn: { lg: `span ${columns}` } });

/**
 * Presentation shots: whole screens composed only from `@/ui` parts and the demo fixtures, in the redesign look
 * (`docs/plans/ui-redesign-v2.md`): display-italic titles, readiness gauge instead of a photo hero, status lists
 * instead of card mosaics, power profiles, and a calm dash (`EmptyValue`) wherever a value is missing.
 *
 * - Do: copy a composition into a feature and replace the fixtures with query data.
 * - Don't: import these screens in the app — they are a catalogue page, not a feature.
 */
const meta = {
  title: 'Showcase',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const RAIL = [
  [
    { key: 'today', label: 'Dzisiaj', to: '/', icon: <HomeOutlinedIcon /> },
    { key: 'history', label: 'Historia', to: '/activities', icon: <DirectionsBikeOutlinedIcon /> },
    { key: 'analysis', label: 'Analiza', to: '/analytics', icon: <BarChartIcon /> },
    { key: 'plan', label: 'Plan', to: '/training', icon: <CalendarMonthOutlinedIcon /> },
    { key: 'routes', label: 'Trasy', to: '/routes', icon: <RouteOutlinedIcon /> },
  ],
  [
    { key: 'segments', label: 'Segmenty', to: '/segments', icon: <LayersOutlinedIcon /> },
    { key: 'weather', label: 'Pogoda', to: '/weather', icon: <CloudOutlinedIcon /> },
    { key: 'health', label: 'Zdrowie', to: '/health', icon: <FavoriteBorderIcon /> },
  ],
  [
    { key: 'profile', label: 'Profil', to: '/profile', icon: <PersonOutlineIcon /> },
    { key: 'settings', label: 'Ustawienia', to: '/settings', icon: <SettingsOutlinedIcon /> },
  ],
];

/** App frame of the redesign: icon rail on the left, flat canvas, no floating cards around the page. */
function Shot({ children, rail = true }: { children: ReactNode; rail?: boolean }) {
  const tokens = useTokens();
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: tokens.canvas, backgroundImage: tokens.pageGlow }}>
      {rail ? (
        <Box sx={{ display: { xs: 'none', md: 'block' }, borderRight: `1px solid ${tokens.surfaceBorder}` }}>
          <IconRail groups={RAIL} ariaLabel="Nawigacja główna" header={<BrandMark icon={<SpeedOutlinedIcon />} />} />
        </Box>
      ) : null}
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: tokens.space.page, display: 'grid', gap: 3, alignContent: 'start' }}>
        {children}
      </Box>
    </Box>
  );
}

const CHECK_IN = [
  { key: 'sleep', label: 'Sen' }, { key: 'legs', label: 'Nogi' },
  { key: 'motivation', label: 'Motywacja' }, { key: 'soreness', label: 'Bolesność mięśni' },
];

/** Today: readiness gauge + recommendation, morning check-in, training state band, last ride and a status list. */
export const Dashboard: Story = {
  render: function Render() {
    const tokens = useTokens();
    const [checkIn, setCheckIn] = useState<Record<string, number | null>>({ sleep: 4, legs: null, motivation: null, soreness: null });
    return (
      <Shot>
        <Box sx={GRID}>
          <Box sx={span(8)}>
            <PageHeader eyebrow="Środa, 11 listopada" title="Dzisiaj" description="Sprawdź gotowość, uzupełnij check-in i zobacz rekomendację na dziś." />
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 3, alignItems: 'center' }}>
              <ReadinessGauge value={null} label="Gotowość" emptyLabel="Brak oceny" size={200} />
              <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' } }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>Rekomendacja dnia</Typography>
                <Typography component="h2" variant="h3" sx={tokens.type.display}>Ustaw dostępność</Typography>
                <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.75 }}>
                  Brakuje informacji o dostępnym czasie, aby dobrać optymalny trening.
                </Typography>
                <Button variant="contained" endIcon={<ArrowForwardIcon />} onClick={noop} sx={{ mt: 2.5 }}>Ustal czas jazdy</Button>
              </Box>
            </Stack>
          </Box>
          <Box sx={span(4)}>
            <Panel title="Poranny check-in" description="Jak się dziś czujesz? 1 – słabo … 5 – świetnie" icon={<MonitorHeartOutlinedIcon />} sx={{ height: '100%' }}>
              <Stack spacing={1.25}>
                {CHECK_IN.map(({ key, label }) => (
                  <CheckInScale key={key} label={label} value={checkIn[key] ?? null} onChange={value => setCheckIn(prev => ({ ...prev, [key]: value }))} />
                ))}
              </Stack>
              <Button variant="outlined" onClick={noop} sx={{ mt: 2 }}>Zapisz check-in</Button>
            </Panel>
          </Box>
        </Box>

        <Box>
          <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: { xs: 2, md: 4 }, alignItems: { md: 'center' } }}>
            <Box sx={{ flex: 1 }}>
              <Typography component="h2" variant="h5" sx={tokens.type.display}>Stan treningowy</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>Tętno, odczucia (RPE, check-in) i forma.</Typography>
            </Box>
            <Metric variant="stat" label="Tętno przy mocy" value="−0,7" unit="bpm" hint="Stan z 6.09.2026" />
            <Metric variant="stat" label="RPE vs oczekiwane" value={<EmptyValue label="Brak danych" />} />
            <Metric variant="stat" label="Forma" value="+2,0" unit="%" />
            <Metric variant="stat" label="Check-in" value="+0,6" />
            <StatusPill label="Stabilnie" variant="outline" />
          </Stack>
          <ProfileBand values={CTL_TREND} markerIndex={9} height={64} ariaLabel={`CTL z ${CTL_TREND[0]} do ${LOAD.ctl} w 6 tygodni`} />
        </Box>

        <Box sx={GRID}>
          <Box sx={span(6)}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <DirectionsBikeOutlinedIcon />
              <Typography component="h2" variant="h6" sx={tokens.type.display}>Ostatni trening</Typography>
            </Stack>
            <Typography component="p" variant="h3" sx={{ ...tokens.type.display, mt: 1 }}>Morning Ride</Typography>
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 4, mt: 2 }}>
              <Metric variant="stat" label="Dystans" value={RIDE.distanceKm} unit="km" />
              <Metric variant="stat" label="Przewyższenie" value={RIDE.elevationM} unit="m" />
              <Metric variant="stat" label="Czas jazdy" value={RIDE.duration} unit="h" />
            </Stack>
            <Button endIcon={<ArrowForwardIcon />} onClick={noop} sx={{ mt: 2 }}>Zobacz szczegóły</Button>
          </Box>
          <Box sx={span(6)}>
            <StatusList ariaLabel="Stan na dziś">
              <StatusRow icon={<HotelOutlinedIcon />} label="Regeneracja"><EmptyValue label="Brak oceny" showLabel /></StatusRow>
              <StatusRow icon={<LayersOutlinedIcon />} label="Obciążenie" description="7/42 dni danych">
                <Box sx={{ width: 140 }}><ProgressTrack value={17} size="xs" ariaLabel="Historia obciążenia: 7 z 42 dni" /></Box>
              </StatusRow>
              <StatusRow icon={<CalendarMonthOutlinedIcon />} label="Następny trening" description={`Jutro · ${RIDE.name}`}>
                <Box sx={{ width: 140 }}><PowerProfileThumb segments={WORKOUT_PROFILE} height={32} ariaLabel={`Profil mocy: ${RIDE.name}`} /></Box>
              </StatusRow>
              <StatusRow icon={<CloudOutlinedIcon />} label="Pogoda treningowa" description="Sprawdź okno pogodowe, wiatr i opady." to="/weather" />
            </StatusList>
          </Box>
        </Box>
      </Shot>
    );
  },
};

/** Analysis: period comparison — load chart, key differences and power table as status lists, conclusions. */
export const Analysis: Story = {
  parameters: { route: '/analytics' },
  render: function Render() {
    const tokens = useTokens();
    const [tab, setTab] = useState('compare');
    const better = (label: string) => <StatusPill label={label} tone="success" size="sm" variant="outline" />;
    return (
      <Shot>
        <Box>
          <PageHeader
            eyebrow="Analiza"
            title="Laboratorium wydolności"
            description="Porównuj okresy, obserwuj obciążenie i analizuj moc bez ukrywania jakości danych."
            meta={(
              <>
                <StatusPill label="A · 28.05–19.08.2026" color={tokens.chart.pmc.CTL} variant="outline" dot />
                <StatusPill label="B · 20.08–11.11.2026" color={tokens.chart.primary} variant="outline" dot />
              </>
            )}
          />
          <SegmentedTabs value={tab} onChange={setTab} ariaLabel="Widok analizy" items={[
            { value: 'compare', label: 'Porównanie okresów', icon: <CompareArrowsIcon /> },
            { value: 'load', label: 'Obciążenie i regeneracja', icon: <ShowChartIcon /> },
            { value: 'power', label: 'Moc', icon: <BoltIcon /> },
            { value: 'form', label: 'Forma dnia', icon: <MonitorHeartOutlinedIcon /> },
          ]} />
        </Box>
        <Box sx={GRID}>
          <Box sx={span(8)}>
            <ChartFrame title="Obciążenie treningowe (CTL)" subtitle="Okres B" icon={<LayersOutlinedIcon />}
              legend={<StatusPill label={`CTL ${LOAD.ctl}`} tone="info" size="sm" />}>
              <Sparkline values={CTL_TREND} color={tokens.chart.pmc.CTL} height={200} grid ariaLabel={`CTL rośnie do ${LOAD.ctl}`} />
              <Stack direction="row" spacing={4} sx={{ mt: 2 }}>
                <LegendStat label="CTL · kondycja" value={LOAD.ctl} color={tokens.chart.pmc.CTL} />
                <LegendStat label="ATL · zmęczenie" value={LOAD.atl} color={tokens.chart.pmc.ATL} />
                <LegendStat label="TSB · forma" value={LOAD.tsb} color={tokens.chart.pmc.TSB} />
              </Stack>
            </ChartFrame>
          </Box>
          <Box sx={span(4)}>
            <Panel title="Kluczowe różnice (B vs A)" icon={<CompareArrowsIcon />} sx={{ height: '100%' }}>
              <StatusList ariaLabel="Różnice między okresami">
                <StatusRow label="Średnie CTL" description="67 → 73">{better('+6 (+9%)')}</StatusRow>
                <StatusRow label="Obciążenie (TSS)" description="4 820 → 5 460">{better('+640 (+13%)')}</StatusRow>
                <StatusRow label="Czas treningu" description="67 h → 76 h">{better('+9 h (+13%)')}</StatusRow>
                <StatusRow label="Śr. RPE" description="Brak ocen w okresie A"><EmptyValue label="Brak danych" /></StatusRow>
              </StatusList>
            </Panel>
          </Box>
          <Box sx={span(6)}>
            <Panel title="Moc — kluczowe czasy" description="Okres A → okres B" icon={<BoltIcon />} sx={{ height: '100%' }}>
              <StatusList ariaLabel="Porównanie mocy">
                <StatusRow label="5 s" description="1 176 W → 1 270 W">{better('+94 W')}</StatusRow>
                <StatusRow label="1 min" description="543 W → 582 W">{better('+39 W')}</StatusRow>
                <StatusRow label="20 min (FTP)" description="258 W → 273 W">{better('+15 W (+5,8%)')}</StatusRow>
                <StatusRow label="60 min" description="Brak wysiłku w okresie A"><EmptyValue label="Brak danych" /></StatusRow>
              </StatusList>
            </Panel>
          </Box>
          <Box sx={span(6)}>
            <Panel title="Wnioski" icon={<ShowChartIcon />} sx={{ height: '100%' }}>
              <StatusList ariaLabel="Wnioski">
                <StatusRow label="Wyższe obciążenie przełożyło się na FTP" description="+13% objętości, FTP +15 W (+5,8%)." />
                <StatusRow label="Poprawa w całym zakresie czasów" description="Największa w krótkich wysiłkach (+8%)." />
                <StatusRow label="Forma stabilna" description="ATL i CTL rosną w zdrowym tempie." to="/analytics" />
              </StatusList>
            </Panel>
          </Box>
        </Box>
      </Shot>
    );
  },
};

/** Workout player: big live numbers, the current step, plan list, control mode and the session's power profile. */
export const Workout: Story = {
  render: function Render() {
    const tokens = useTokens();
    const [mode, setMode] = useState('erg');
    const plan = [
      { id: 'w', name: 'Rozgrzewka', detail: '15 min', target: '140–196 W' },
      { id: 's1', name: 'Sweet spot 1', detail: '12 min', target: '233–249 W', current: true },
      { id: 'r1', name: 'Przerwa', detail: '5 min', target: '133 W' },
      { id: 's2', name: 'Sweet spot 2', detail: '12 min', target: '233–249 W' },
      { id: 'free', name: 'Swobodnie', detail: 'LAP', target: null },
    ];
    return (
      <Shot rail={false}>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
          <BrandMark icon={<SpeedOutlinedIcon />} />
          <Typography component="h1" variant="h4" sx={{ ...tokens.type.display, flex: 1 }}>{RIDE.name}</Typography>
          <StatusPill label="Elite Suito" tone="success" variant="outline" dot />
          <StatusPill label="HRM · 82%" tone="success" variant="outline" dot />
          <StatusPill label="REC 14:12" tone="error" variant="solid" dot />
        </Stack>

        <Stack direction={{ xs: 'column', md: 'row' }} useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ gap: 3, justifyContent: 'space-around' }}>
          <Metric variant="hero" size="xl" align="center" label="Kadencja" value="91" unit="rpm" />
          <Metric variant="hero" size="xl" align="center" label="Moc" value="241" unit="W" badge={<StatusPill label="cel 240 W ±5%" tone="success" size="sm" variant="outline" />} />
          <Metric variant="hero" size="xl" align="center" label="Tętno" value={RIDE.avgHr} unit="bpm" hint="śr. 138 · maks 151" />
          <Stack spacing={0.5} sx={{ minWidth: 200 }}>
            <Metric label="Czas treningu" value="14:12" unit="/ 1:30:00" size="sm" icon={<TimerOutlinedIcon />} />
            <Metric label="Dystans" value="7,4" unit="km" size="sm" />
            <Metric label="TSS" value="16" size="sm" />
          </Stack>
        </Stack>

        <Box sx={GRID}>
          <Box sx={span(8)}>
            <Panel variant="hero" sx={{ height: '100%', pt: 2.5 }}>
              <Stack direction="row" spacing={1}>
                <StatusPill label="Krok 2 z 7" variant="outline" size="sm" />
                <StatusPill label="Z4 · 88–94%" color={tokens.chart.zone.Z4} variant="outline" size="sm" />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'flex-end' }, gap: 2, mt: 1.5 }}>
                <Box>
                  <Typography component="h2" variant="h2" sx={tokens.type.display}>Sweet spot 1</Typography>
                  <Typography variant="h6" component="p" sx={{ color: 'text.secondary' }}>12 min @ 233–249 W</Typography>
                </Box>
                <Box sx={{ textAlign: { sm: 'right' } }}>
                  <Typography component="p" variant="h1" sx={tokens.type.display}>05:48</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>do końca kroku</Typography>
                </Box>
              </Stack>
              <Box sx={{ mt: 2.5 }}>
                <ProgressTrack value={52} size="sm" scale={['06:12', '12:00']} ariaLabel="Postęp kroku 52%" />
              </Box>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>Następny: Przerwa · 5 min @ 133 W</Typography>
            </Panel>
          </Box>
          <Box sx={span(4)}>
            <Panel title="Plan treningu" action={<Typography variant="body2" sx={{ color: 'text.secondary' }}>zostało 1:15:48</Typography>} sx={{ height: '100%' }}>
              <StatusList ariaLabel="Kroki treningu">
                {plan.map(step => (
                  <StatusRow key={step.id} label={step.name} description={step.detail}>
                    {step.current ? <StatusPill label="Teraz" tone="primary" size="sm" /> : null}
                    <Typography variant="body2" sx={{ ml: 1, fontWeight: tokens.type.weight.label }}>
                      {step.target ?? <EmptyValue label="Moc dowolna" showLabel />}
                    </Typography>
                  </StatusRow>
                ))}
              </StatusList>
            </Panel>
          </Box>
        </Box>

        <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 2, alignItems: { md: 'center' } }}>
          <SegmentedTabs value={mode} onChange={setMode} ariaLabel="Sterowanie trenażerem" items={[
            { value: 'erg', label: 'ERG' }, { value: 'resistance', label: 'Opór' }, { value: 'free', label: 'Wolna' },
          ]} />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>Trenażer trzyma cel 240 W niezależnie od przełożenia i kadencji.</Typography>
        </Stack>

        <PowerProfileThumb segments={WORKOUT_PROFILE} height={120} ariaLabel={`Profil treningu ${RIDE.name}, 90 min`} />

        <Stack direction="row" spacing={2} sx={{ justifyContent: 'center', alignItems: 'center' }}>
          <RoundAction variant="bubble" size="lg" aria-label="Zmniejsz intensywność" icon={<RemoveIcon />} onClick={noop} />
          <Typography variant="h6" component="p">+0%</Typography>
          <RoundAction variant="bubble" size="lg" aria-label="Zwiększ intensywność" icon={<AddIcon />} onClick={noop} />
          <RoundAction variant="accent" size="xl" aria-label="Pauza" icon={<PauseIcon />} onClick={noop} />
          <RoundAction variant="bubble" size="lg" aria-label="Następny krok" icon={<SkipNextIcon />} onClick={noop} />
          <Button color="error" variant="outlined" onClick={noop}>Zakończ</Button>
        </Stack>
      </Shot>
    );
  },
};
