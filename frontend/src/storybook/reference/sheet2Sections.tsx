import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import LandscapeOutlinedIcon from '@mui/icons-material/LandscapeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import ParkOutlinedIcon from '@mui/icons-material/ParkOutlined';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import {
  AppTopBar, BrandMark, CalendarDay, DataTable, Delta, IconRail, KeyNumbersBand, Panel, PlayerReadout, RoundAction, SearchField,
  StatusPill, StepProgress, StreamChart, useTokens, WorkoutTile, ZoneBars, type CalendarDayState, type PowerProfileSegment,
} from '@/ui';

import type { ReactNode } from 'react';

/** Sheet-2 sections of `Reference/Design system`, shared by the per-section stories and the whole-sheet composition. */

function Caption({ children }: { children: ReactNode }) {
  return <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', fontWeight: 500, lineHeight: 1.3, whiteSpace: 'pre-line' }}>{children}</Typography>;
}

export function Brand() {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
      <BrandMark icon={<TrackChangesRoundedIcon />} size={38} />
      <Typography variant="body1" sx={{ fontWeight: 800, letterSpacing: '0.02em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Training Lab</Typography>
    </Stack>
  );
}

export function TopBarSection() {
  const [query, setQuery] = useState('');
  return (
    <Panel title="Górny pasek (top bar)" description="Stały pasek nawigacyjny aplikacji.">
      <AppTopBar
        brand={<Brand />}
        menu={<IconButton aria-label="Menu"><MenuRoundedIcon /></IconButton>}
        search={<SearchField value={query} onChange={setQuery} placeholder="Szukaj aktywności, tras, sesji..." />}
        actions={(
          <>
            <StatusPill tone="success" variant="outline" label="LOCAL" />
            <RoundAction variant="bubble" size="md" aria-label="Synchronizuj" icon={<SwapHorizRoundedIcon />} />
            <RoundAction variant="bubble" size="md" aria-label="PL, język polski" icon={<Typography component="span" sx={{ fontWeight: 800, fontSize: '0.875rem' }}>PL</Typography>} />
            <RoundAction variant="bubble" size="md" aria-label="Motyw" icon={<LightModeOutlinedIcon />} />
            <RoundAction variant="accentOutline" shape="circle" size="md" aria-label="Profil" icon={<PersonRoundedIcon />} />
          </>
        )}
      />
    </Panel>
  );
}

export function RailStatesSection() {
  const t = useTokens();
  const states = [
    // the story's route is /rides, so only the last rail shows the current section; hover is forced for the reference
    { key: 'default', label: 'Domyślny', to: '/rides-default', sx: {} },
    { key: 'hover', label: 'Najechanie', to: '/rides-hover', sx: { '& a': { bgcolor: t.surfaceBorder } } },
    { key: 'active', label: 'Aktywny', to: '/rides', sx: {} },
  ];
  return (
    <Panel title="Pasek ikon (nawigacja boczna)" description="Nawigacja główna – stany.">
      <Stack direction="row" sx={{ justifyContent: 'space-around' }}>
        {states.map((s) => (
          <Stack key={s.key} spacing={0.5} sx={{ alignItems: 'center', '& nav': { py: 0, width: 'auto' }, '& nav > div': { py: 0 }, ...s.sx }}>
            <IconRail ariaLabel={`Stan: ${s.label}`} groups={[[{ key: 'rides', label: 'Przejazdy', to: s.to, icon: <DirectionsBikeOutlinedIcon /> }]]} />
            <Caption>{s.label}</Caption>
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}

export function KeyNumbersSection() {
  return (
    <Panel title="Pasmo kluczowych liczb (szczegóły jazdy)" description="Zestaw głównych parametrów aktywności w wyróżnionym paśmie.">
      <KeyNumbersBand ariaLabel="Kluczowe liczby jazdy" items={[
        { key: 'distance', label: 'Dystans', value: '34,4 km' },
        { key: 'time', label: 'Czas', value: '1:37:12' },
        { key: 'power', label: 'Moc śr.', value: '150 W', tone: 'primary' },
        { key: 'hr', label: 'Tętno śr.', value: '133 bpm' },
        { key: 'elevation', label: 'Przewyższenie', value: '480 m' },
        { key: 'cadence', label: 'Kadencja', value: '72 rpm' },
      ]} />
    </Panel>
  );
}

// deterministic "noise" so the reference renders the same every time
const wobble = (i: number) => Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 4.1414) * 0.3 + Math.sin(i * 0.7) * 0.2;
const INTERVALS = [{ start: 780, end: 1320 }, { start: 1440, end: 1980 }, { start: 2760, end: 3180 }, { start: 3660, end: 4260 }];
const TIME = Array.from({ length: 1200 }, (_, i) => i * 5);
const inInterval = (s: number) => INTERVALS.some((iv) => s >= iv.start && s <= iv.end);
const POWER = TIME.map((s, i) => Math.round((inInterval(s) ? 138 : 92) + wobble(i) * 22));
const HR = TIME.map((s, i) => Math.round((inInterval(s) ? 158 : 128) + wobble(i + 3) * 4));
const ALTITUDE = TIME.map((s) => Math.round(260 + 50 * Math.sin(s / 900)));

export function StreamSection() {
  return (
    <StreamChart
      title="Wykres strumieniowy (moc / tętno / wysokość)"
      description="Przebieg parametrów w czasie z interwałami, podglądem wartości i przełącznikami."
      toggleLabel="Seria na wykresie"
      time={TIME}
      intervals={INTERVALS}
      intervalLabel="Interwał (Tempo, 2 × 20 min)"
      height={150}
      defaultHoverIndex={313}
      series={[
        { key: 'power', label: 'Moc', unit: 'W', icon: <BoltRoundedIcon />, values: POWER },
        { key: 'hr', label: 'Tętno', unit: 'bpm', icon: <FavoriteBorderRoundedIcon />, values: HR },
        { key: 'altitude', label: 'Wysokość', unit: 'm', icon: <LandscapeOutlinedIcon />, values: ALTITUDE },
      ]}
    />
  );
}

export function ZonesSection() {
  return (
    <Panel title="Strefy mocy" description="Rozkład czasu w strefach mocy (FTP 280 W).">
      <ZoneBars ariaLabel="Czas w strefach mocy" zones={[
        { zone: 'Z1', fraction: 0.18, time: '17:28' }, { zone: 'Z2', fraction: 0.32, time: '31:04' }, { zone: 'Z3', fraction: 0.28, time: '27:10' },
        { zone: 'Z4', fraction: 0.17, time: '16:28' }, { zone: 'Z5', fraction: 0.05, time: '4:42' },
      ]} />
    </Panel>
  );
}

export function CompareTableSection() {
  const rows = [
    ['10.11.2026', '1:37:12', '150 W', '162 W', '133 bpm', '100 %', 'success'],
    ['28.10.2026', '1:39:05', '148 W', '159 W', '132 bpm', '−1,3 %', 'error'],
    ['14.10.2026', '1:41:22', '143 W', '155 W', '131 bpm', '−4,7 %', 'error'],
    ['30.09.2026', '1:44:18', '139 W', '151 W', '130 bpm', '−7,6 %', 'error'],
  ] as const;
  return (
    <Panel title="Porównanie przejazdów (ta sama trasa)" description="Wyniki z kolejnych przejazdów na tej samej trasie.">
      <DataTable ariaLabel="Przejazdy tej samej trasy" columns={[
        { key: 'date', label: 'Data' }, { key: 'time', label: 'Czas' }, { key: 'power', label: 'Moc śr.', strong: true },
        { key: 'np', label: 'NP' }, { key: 'hr', label: 'Tętno śr.' }, { key: 'result', label: 'Wynik', align: 'right' },
      ]} rows={rows.map(([date, time, power, np, hr, result, tone], i) => ({
        id: date,
        highlight: i === 0,
        cells: {
          date: i === 0 ? <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><span>{date}</span><StatusPill size="sm" variant="solid" tone="primary" label="Teraz" /></Stack> : date,
          time, power, np, hr, result: <Delta tone={tone}>{result}</Delta>,
        },
      }))} />
    </Panel>
  );
}

export function SegmentsSection() {
  const t = useTokens();
  const rows = [
    { name: 'Przegorzały – podjazd', icon: <EmojiEventsRoundedIcon sx={{ color: t.tone.warning.fill }} />, distance: '2,1 km', time: '6:12', result: '−0:14', tone: 'success' as const },
    { name: 'Kopiec Kościuszki', icon: <LandscapeOutlinedIcon />, distance: '1,4 km', time: '4:22', result: '−0:08', tone: 'success' as const },
    { name: 'Lasek Wolski – środek', icon: <ParkOutlinedIcon />, distance: '3,8 km', time: '11:05', result: '+0:21', tone: 'error' as const },
  ];
  return (
    <Panel title="Segmenty" description="Odcinki z pomiarem czasu i różnicą względem rekordu.">
      <DataTable ariaLabel="Segmenty przejazdu" columns={[
        { key: 'name', label: 'Segment' }, { key: 'distance', label: 'Dystans' }, { key: 'time', label: 'Czas', strong: true }, { key: 'result', label: 'Wynik', align: 'right' },
      ]} rows={rows.map((r) => ({
        id: r.name,
        cells: {
          name: <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', '& svg': { fontSize: 18 } }}>{r.icon}<span>{r.name}</span></Stack>,
          distance: r.distance, time: r.time, result: <Delta tone={r.tone}>{r.result}</Delta>,
        },
      }))} />
    </Panel>
  );
}

export function CalendarSection() {
  const days: Array<[number, CalendarDayState, string]> = [
    [10, 'today', 'Dziś\n(aktywny)'], [11, 'done', 'Wykonany\n(trening)'], [12, 'planned', 'Zaplanowany\n(trening)'],
    [13, 'rest', 'Odpoczynek\n(regeneracja)'], [14, 'missed', 'Pominięty\n(niewykonany)'],
  ];
  return (
    <Panel title="Kalendarz – stany dni" description="Stany komórek w kalendarzu planu.">
      <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 1 }}>
        {days.map(([day, state, caption]) => (
          <Stack key={day} spacing={1} sx={{ alignItems: 'center', width: 62, '& .MuiTypography-caption': { fontSize: '0.625rem' } }}>
            <CalendarDay day={day} state={state} ariaLabel={`${day} listopada: ${caption.replace('\n', ' ')}`} />
            <Caption>{caption}</Caption>
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}

const TEMPO: PowerProfileSegment[] = [
  { durationSec: 240, level: 0.2, zone: 'Z1' }, { durationSec: 240, level: 0.38, zone: 'Z2' }, { durationSec: 360, level: 0.62, zone: 'Z2' },
  { durationSec: 900, level: 1, zone: 'Z3' }, { durationSec: 450, level: 0.62, zone: 'Z2' }, { durationSec: 900, level: 1, zone: 'Z3' },
  { durationSec: 360, level: 0.62, zone: 'Z2' }, { durationSec: 240, level: 0.38, zone: 'Z2' }, { durationSec: 240, level: 0.2, zone: 'Z1' },
];

export function WorkoutTileSection() {
  return (
    <Panel title="Kafelek treningu (plan)" description="Zaplanowana jednostka z profilem mocy.">
      <WorkoutTile title="Tempo 2×20" meta="75 min  •  80 TSS" segments={TEMPO} to="/plan/1" />
    </Panel>
  );
}

export function PlayerSection() {
  const t = useTokens();
  const divider = { alignSelf: 'stretch', width: '1px', bgcolor: t.panel.divider, my: 1 };
  return (
    <Panel title="Odtwarzacz treningu (trening w toku)" description="Podgląd kluczowych parametrów, bieżącego kroku i postępu jednostki.">
      <Stack direction="row" spacing={3.5} sx={{ alignItems: 'center' }}>
        <PlayerReadout emphasis="primary" icon={<BoltRoundedIcon />} label="Moc" value="278 W"
          target={<StatusPill variant="outline" tone="primary" label="Cel: 280 W  ±5 %" />} />
        <Box sx={divider} />
        <PlayerReadout icon={<TimerOutlinedIcon />} label="Kadencja" value="92 rpm" />
        <Box sx={divider} />
        <PlayerReadout icon={<FavoriteBorderRoundedIcon />} label="Tętno" value="165 bpm" />
        <Box sx={divider} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <StepProgress step="Krok 2 z 4" title="Tempo – 20:00" remainingLabel="Pozostało" remaining="12:46" progress={0.68} ariaLabel="Postęp kroku" />
        </Box>
        <Stack direction="row" spacing={2.5}>
          <RoundAction variant="accentOutline" size="lg" aria-label="Pauza" icon={<PauseRoundedIcon />} />
          <RoundAction variant="outline" size="lg" aria-label="Zakończ" icon={<StopRoundedIcon />} />
        </Stack>
      </Stack>
    </Panel>
  );
}
