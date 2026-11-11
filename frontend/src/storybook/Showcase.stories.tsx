import AppsIcon from '@mui/icons-material/Apps';
import BedtimeOutlinedIcon from '@mui/icons-material/BedtimeOutlined';
import BoltIcon from '@mui/icons-material/Bolt';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import LandscapeOutlinedIcon from '@mui/icons-material/LandscapeOutlined';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import NorthEastIcon from '@mui/icons-material/NorthEast';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import SearchIcon from '@mui/icons-material/Search';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Box, Stack, Typography } from '@mui/material';

import LightweightRoutePreview from '@/components/activity/LightweightRoutePreview';
import { demoPolyline } from '@/storybook/fixtures/activity';
import { CTL_TREND, DAILY_TSS, LOAD, RIDE, noop, workoutSegments } from '@/storybook/fixtures/ui';
import {
  BrandMark, ChartFrame, DotMatrixChart, DotMatrixRow, HeroCard, IconBubble, LegendStat, Metric,
  PageHeader, ProgressTrack, RoundAction, SectionHeader, Sparkline, StatRow, StatusPill, Surface, Widget,
  WidgetCell, WidgetGrid, useTokens,
} from '@/ui';
import { getCyclingHeroIllustrationPath } from '@/utils/illustrationAssets';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';

/**
 * Presentation shots: whole screens composed only from `@/ui` parts and the demo fixtures, laid out like
 * the reference dashboard the look is based on. Use them to see how the parts work together (spacing,
 * type scale, colour roles) and as a starting point for a new screen.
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

/** Grey backdrop + floating canvas, like a design-presentation shot. */
function Shot({ children }: { children: ReactNode }) {
  const tokens = useTokens();
  return (
    <Box sx={{ bgcolor: tokens.trackBg, p: { xs: 0, md: 6 }, minHeight: '100vh' }}>
      <Box
        sx={{
          maxWidth: 1600,
          mx: 'auto',
          bgcolor: tokens.canvas,
          backgroundImage: tokens.pageGlow,
          boxShadow: tokens.cardShadowHover,
          borderRadius: { md: `${tokens.radius.hero}px` },
          p: tokens.space.page,
          display: 'grid',
          gap: 3,
        }}
      >
        <ShotTopBar />
        {children}
      </Box>
    </Box>
  );
}

function ShotTopBar() {
  const tokens = useTokens();
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <BrandMark icon={<SpeedOutlinedIcon />} />
      <Typography sx={{ fontWeight: tokens.type.weight.display, letterSpacing: tokens.type.tracking.eyebrow }}>TRAINING LAB</Typography>
      <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 1, pl: 2 }}>
        <StatusPill label="Strava · zsynchronizowano" tone="success" dot size="sm" />
        <StatusPill label="Elite Suito" variant="outline" size="sm" />
      </Box>
      <Box sx={{ flex: 1 }} />
      <Stack
        direction="row"
        spacing={1}
        sx={{
          display: { xs: 'none', sm: 'flex' },
          alignItems: 'center',
          bgcolor: tokens.searchPill,
          borderRadius: `${tokens.radius.pill}px`,
          px: 2,
          height: tokens.control.md,
          color: 'text.secondary',
        }}
      >
        <SearchIcon fontSize="small" />
        <Typography variant="body2">Szukaj aktywności…</Typography>
      </Stack>
      <RoundAction variant="bubble" size="md" aria-label="Powiadomienia" icon={<NotificationsNoneIcon />} />
      <RoundAction variant="bubble" size="md" aria-label="Menu" icon={<AppsIcon />} />
    </Stack>
  );
}

function RouteWidget() {
  return (
    <Widget
      title="Ulubiona pętla"
      subtitle="Kraków → Ojców → Kraków"
      icon={<RouteOutlinedIcon />}
      media={<LightweightRoutePreview activityName="Ulubiona pętla" summaryPolyline={demoPolyline} height={230} />}
      sx={{ height: '100%' }}
    >
      <Stack direction="row" spacing={4}>
        <Metric variant="stat" label="Dystans" value={RIDE.distanceKm} unit="km" />
        <Metric variant="stat" label="Przewyższenie" value={RIDE.elevationM} unit="m" />
        <Metric variant="stat" label="Czas" value={RIDE.duration} unit="h" />
      </Stack>
      <Box sx={{ mt: 2 }}>
        <StatRow
          items={[
            { id: 'km', icon: <RouteOutlinedIcon />, value: '63.7', unit: 'km', label: 'Tydzień' },
            { id: 'min', icon: <TimerOutlinedIcon />, value: '298', unit: 'min', tone: 'warning', label: 'Czas jazdy' },
            { id: 'kcal', icon: <LocalFireDepartmentOutlinedIcon />, value: '9 277', unit: 'kcal', tone: 'error', label: 'Energia' },
          ]}
        />
      </Box>
    </Widget>
  );
}

function ActivityWidget() {
  const tokens = useTokens();
  return (
    <Widget
      title="Aktywność"
      icon={<LocalFireDepartmentOutlinedIcon />}
      action={<StatusPill label="87%" variant="solid" tone="primary" dot />}
      sx={{ height: '100%' }}
    >
      <Metric variant="hero" label="Energia z ostatniej jazdy" value={RIDE.kcal} unit="kcal" hint="Lepiej niż średnia z 4 tygodni" />
      <Box sx={{ my: 2 }}>
        <Sparkline values={CTL_TREND} markerIndex={9} ariaLabel={`CTL rośnie z ${CTL_TREND[0]} do ${LOAD.ctl}`} />
      </Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
        <LegendStat label="Z2" value="127" unit="min" color={tokens.chart.zone.Z2} />
        <LegendStat label="Z3" value="38" unit="min" color={tokens.chart.zone.Z3} />
        <LegendStat label="Z4" value="36" unit="min" color={tokens.chart.zone.Z4} />
      </Stack>
    </Widget>
  );
}

function TrainingWidget() {
  const tokens = useTokens();
  return (
    <Widget
      title="Obciążenie"
      icon={<FitnessCenterIcon />}
      action={<Box sx={{ width: 110 }}><ProgressTrack value={68} size="xs" valueLabel="ATL 40" ariaLabel="Zmęczenie 68% progu" /></Box>}
      sx={{ height: '100%' }}
    >
      <Metric variant="hero" label="TSS ostatniej jazdy" value={RIDE.tss} unit="TSS" hint="Trzymaj regularność w tym tygodniu" />
      <Box sx={{ mt: 2 }}>
        <DotMatrixChart
          columns={DAILY_TSS}
          color={tokens.chart.secondary}
          activeId="d12"
          axis={['2 tyg. temu', 'tydzień temu', 'dziś']}
          ariaLabel="Dzienny TSS z ostatnich dwóch tygodni"
        />
      </Box>
    </Widget>
  );
}

function RecoveryWidget() {
  return (
    <Widget
      title="Regeneracja"
      icon={<BedtimeOutlinedIcon />}
      action={<StatusPill label="HRV w normie" tone="success" icon={<BoltIcon />} size="sm" />}
      sx={{ height: '100%' }}
    >
      <Typography variant="h6" component="p" sx={{ mt: 1 }}>Forma na jutro</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
        Lekki dzień dziś da świeżość na sobotnią długą jazdę.
      </Typography>
      <Surface variant="muted" padding="sm">
        <Stack direction="row" sx={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
          <Metric variant="hero" size="xl" label="Gotowość" value="89" unit="%" />
          <Box sx={{ flex: 1, maxWidth: 140 }}>
            <ProgressTrack value={72} tone="primary" label="TSB" valueLabel={LOAD.tsb} ariaLabel={`Forma ${LOAD.tsb}`} />
          </Box>
        </Stack>
      </Surface>
      <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 2.5 }}>
        <Metric variant="stat" label="Sen" value="7:40" unit="h" />
        <Metric variant="stat" label="HRV" value="62" unit="ms" />
        <Metric variant="stat" label="Tętno spocz." value="48" unit="bpm" />
      </Stack>
    </Widget>
  );
}

/** The reference layout: hero + route card on top, three metric widgets below. */
export const Dashboard: Story = {
  render: () => (
    <Shot>
      <WidgetGrid>
        <WidgetCell span={8} tablet={12}>
          <HeroCard
            image={{ src: getCyclingHeroIllustrationPath('today'), alt: 'Szosa o świcie' }}
            headingComponent="h1"
            eyebrow="Rekomendacja dnia"
            tags={['Sweet spot']}
            title={<>Moc progowa<br />buduje się dziś</>}
            caption="Kraków · trenażer · 90 min"
            stat={{ label: 'FTP', value: '265', unit: 'W', icon: <BoltIcon /> }}
            action={{ label: 'Otwórz plan', onClick: noop, icon: <NorthEastIcon /> }}
            minHeight={{ xs: 360, md: 460 }}
          />
        </WidgetCell>
        <WidgetCell span={4} tablet={12}><RouteWidget /></WidgetCell>
        <WidgetCell span={4} tablet={6}><ActivityWidget /></WidgetCell>
        <WidgetCell span={4} tablet={6}><TrainingWidget /></WidgetCell>
        <WidgetCell span={4} tablet={12}><RecoveryWidget /></WidgetCell>
      </WidgetGrid>
    </Shot>
  ),
};

/** Analysis: page header, load chart, zone distribution and the form scale. */
export const Analysis: Story = {
  render: function Render() {
    const tokens = useTokens();
    const zones = tokens.chart.zone;
    return (
      <Shot>
        <PageHeader
          eyebrow="Analiza"
          title="Laboratorium wydolności"
          description="Ostatnie 6 tygodni: obciążenie, strefy i forma."
          meta={<StatusPill label="Dane z 5 min temu" tone="success" dot size="sm" />}
        />
        <WidgetGrid>
          <WidgetCell span={8} tablet={12}>
            <ChartFrame
              title="Kondycja (CTL)"
              subtitle="Ostatnie 6 tygodni"
              icon={<ShowChartIcon />}
              legend={<StatusPill label={`CTL ${LOAD.ctl}`} tone="info" size="sm" />}
            >
              <Sparkline values={CTL_TREND} color={tokens.chart.pmc.CTL} height={200} ariaLabel={`CTL rośnie do ${LOAD.ctl}`} />
              <Stack direction="row" spacing={4} sx={{ mt: 2 }}>
                <LegendStat label="CTL · kondycja" value={LOAD.ctl} color={tokens.chart.pmc.CTL} />
                <LegendStat label="ATL · zmęczenie" value={LOAD.atl} color={tokens.chart.pmc.ATL} />
                <LegendStat label="TSB · forma" value={LOAD.tsb} color={tokens.chart.pmc.TSB} />
              </Stack>
            </ChartFrame>
          </WidgetCell>
          <WidgetCell span={4} tablet={12}>
            <HeroCard
              image={{ src: getCyclingHeroIllustrationPath('analytics'), alt: 'Kokpit z danymi treningowymi' }}
              eyebrow="Rekord"
              action={{ label: 'Otwórz krzywą mocy', onClick: noop, icon: <NorthEastIcon /> }}
              title="Krzywa mocy"
              description="Nowy rekord 20 min — zaktualizuj FTP."
              metrics={[
                { id: 'p20', label: '20 min', value: '279', unit: 'W' },
                { id: 'p5', label: '5 min', value: '318', unit: 'W' },
              ]}
              minHeight={{ xs: 320, md: 384 }}
            />
          </WidgetCell>
          <WidgetCell span={6} tablet={12}>
            <Widget title="Czas w strefach" subtitle="Ten tydzień" icon={<SpeedOutlinedIcon />}>
              <Stack spacing={1.5}>
                <DotMatrixRow label="Z1" valueLabel="42 min" filled={3} color={zones.Z1} />
                <DotMatrixRow label="Z2" valueLabel="3 h 10" filled={11} color={zones.Z2} />
                <DotMatrixRow label="Z3" valueLabel="38 min" filled={3} color={zones.Z3} />
                <DotMatrixRow label="Z4" valueLabel="36 min" filled={3} color={zones.Z4} />
                <DotMatrixRow label="Z5" valueLabel="8 min" filled={1} color={zones.Z5} />
              </Stack>
            </Widget>
          </WidgetCell>
          <WidgetCell span={6} tablet={12}>
            <Widget title="Forma" subtitle="TSB −30…+30" icon={<FavoriteBorderIcon />} action={<StatusPill label="Produktywnie" tone="warning" size="sm" />}>
              <Metric variant="hero" label="Bilans formy" value={LOAD.tsb} hint="Zmęczenie po bloku — planowany luz w niedzielę" />
              <Box sx={{ mt: 3 }}>
                <ProgressTrack mode="marker" value={26} scale={['−30', '+30']} ariaLabel={`Forma ${LOAD.tsb} na skali od −30 do +30`} />
              </Box>
              <Stack direction="row" spacing={4} sx={{ mt: 3 }}>
                <Metric label="Śr. moc" value={RIDE.avgPowerW} unit="W" size="md" />
                <Metric label="NP" value={RIDE.normalizedPowerW} unit="W" size="md" />
                <Metric label="Śr. tętno" value={RIDE.avgHr} unit="bpm" size="md" />
              </Stack>
            </Widget>
          </WidgetCell>
        </WidgetGrid>
      </Shot>
    );
  },
};

/** Workout: today's session hero, its zone profile and the step list. */
export const Workout: Story = {
  render: function Render() {
    const tokens = useTokens();
    const zones = tokens.chart.zone;
    const steps = [
      { id: 'w', name: 'Rozgrzewka', detail: '15 min · 55–70% FTP', zone: 'Z2', color: zones.Z2 },
      { id: 's1', name: 'Sweet spot 1', detail: '12 min · 88–94% FTP', zone: 'Z4', color: zones.Z4 },
      { id: 'r1', name: 'Przerwa', detail: '5 min · 50% FTP', zone: 'Z1', color: zones.Z1 },
      { id: 's2', name: 'Sweet spot 2', detail: '12 min · 88–94% FTP', zone: 'Z4', color: zones.Z4 },
    ];
    return (
      <Shot>
        <HeroCard
          image={{ src: getCyclingHeroIllustrationPath('training'), alt: 'Rower na trenażerze gotowy do jazdy' }}
          headingComponent="h1"
          eyebrow="Trening na dziś"
          title={RIDE.name}
          caption="Wt 11 lis · trenażer · ERG"
          description="Trzy 12-minutowe bloki na 88–94% FTP z 5 minutami luzu pomiędzy."
          tags={['ERG', 'FTP 265 W']}
          metrics={[
            { id: 'tss', label: 'Cel obciążenia', value: RIDE.tss, unit: 'TSS' },
            { id: 'if', label: 'Intensywność', value: '0.86', unit: 'IF' },
            { id: 'time', label: 'Czas', value: '90', unit: 'min' },
          ]}
          action={{ label: 'Start treningu', onClick: noop, icon: <PlayArrowIcon /> }}
          minHeight={{ xs: 380, md: 420 }}
        />
        <SectionHeader eyebrow="Profil" title="Przebieg sesji" description="Strefy wg FTP 265 W." />
        <WidgetGrid>
          <WidgetCell span={8} tablet={12}>
            <Widget title="Strefy w czasie" icon={<ShowChartIcon />} action={<StatusPill label="57.5 km wirtualnie" variant="outline" size="sm" />}>
              <ProgressTrack value={38} size="md" segments={workoutSegments(tokens)} scale={['0:00', '1:30']} ariaLabel="Postęp treningu 38%" />
              <Stack direction="row" spacing={4} sx={{ mt: 3 }}>
                <Metric variant="stat" label="Moc docelowa" value="240" unit="W" size="lg" />
                <Metric variant="stat" label="Kadencja" value="92" unit="rpm" size="lg" />
                <Metric variant="stat" label="Tętno" value={RIDE.avgHr} unit="bpm" size="lg" />
              </Stack>
              <Box sx={{ mt: 3 }}>
                <StatRow
                  items={[
                    { id: 'ftp', icon: <BoltIcon />, value: '265', unit: 'W', label: 'FTP' },
                    { id: 'wkg', icon: <SpeedOutlinedIcon />, value: '3.6', unit: 'W/kg', tone: 'info', label: 'Moc względna' },
                    { id: 'streak', icon: <LocalFireDepartmentOutlinedIcon />, value: '12', unit: 'dni', tone: 'error', label: 'Seria' },
                  ]}
                />
              </Box>
            </Widget>
          </WidgetCell>
          <WidgetCell span={4} tablet={12}>
            <Widget title="Kroki" icon={<DirectionsBikeOutlinedIcon />} sx={{ height: '100%' }}>
              <Stack spacing={1.25}>
                {steps.map((step) => (
                  <Stack key={step.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <IconBubble size="sm"><LandscapeOutlinedIcon fontSize="small" /></IconBubble>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label }}>{step.name}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>{step.detail}</Typography>
                    </Box>
                    <StatusPill label={step.zone} color={step.color} size="sm" />
                  </Stack>
                ))}
              </Stack>
            </Widget>
          </WidgetCell>
        </WidgetGrid>
      </Shot>
    );
  },
};
