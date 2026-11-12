import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import DirectionsBikeRoundedIcon from '@mui/icons-material/DirectionsBikeRounded';
import EastRoundedIcon from '@mui/icons-material/EastRounded';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import HandymanOutlinedIcon from '@mui/icons-material/HandymanOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import LandscapeOutlinedIcon from '@mui/icons-material/LandscapeOutlined';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { Box, Button, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState } from 'react';

import {
  CheckInScale, Delta, FilterSelect, IconRail, Metric, Panel, PowerProfileThumb, ProfileBand, ReadinessGauge, RoundAction, SearchField, SegmentedTabs,
  StatusList, StatusPill, StatusRow, useTokens, type IconRailItem, type PowerProfileSegment,
} from '@/ui';

import { crop1, crop2, SHEET_1, SHEET_2, type MockupCrop } from './crops';
import {
  CalendarSection, CompareTableSection, KeyNumbersSection, PlayerSection, RailStatesSection, SegmentsSection, StreamSection, TopBarSection,
  WorkoutTileSection, ZonesSection,
} from './sheet2Sections';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';

/**
 * The 1:1 reference of the component sheets (docs/design/redesign/components-sheet*.webp). Each story rebuilds one
 * sheet section from `@/ui` at the size of its crop; switch the toolbar "compare" to side or overlay to check it.
 */
const meta = {
  title: 'Reference/Design system',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** A sheet section at the size of its crop; `grow` lets content wider than the sheet (real type sizes) show in full. */
function Section({ crop, grow = false, children }: { crop: MockupCrop; grow?: boolean; children: ReactNode }) {
  const [, , w, h] = crop.rect;
  return <Box sx={{ width: grow ? 'max-content' : w, minWidth: w, minHeight: h, display: 'flex', '& > *': { flex: 1 } }}>{children}</Box>;
}

function Caption({ children }: { children: ReactNode }) {
  return <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center', lineHeight: 1.3, whiteSpace: 'pre-line' }}>{children}</Typography>;
}

const reference = (crop: MockupCrop, render: () => ReactNode, grow = false): Story => ({
  parameters: { mockup: crop },
  render: () => <Section crop={crop} grow={grow}>{render()}</Section>,
});

// --- Palette ---------------------------------------------------------------------------------------------------

function Swatch({ color, name, hex, role, small = false }: { color: string; name: string; hex: string; role?: string; small?: boolean }) {
  const tokens = useTokens();
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ width: 84, height: small ? 34 : 46, borderRadius: '8px', bgcolor: color, border: `1px solid ${tokens.surfaceBorder}`, mb: small ? 1.25 : 0.75 }} />
      <Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 700, lineHeight: 1.25, whiteSpace: 'nowrap' }}>{name}</Typography>
      <Typography variant="body2" sx={{ fontSize: '0.8125rem', lineHeight: 1.3 }}>{hex.toUpperCase()}</Typography>
      {role ? <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontWeight: 500, mt: 0.5, lineHeight: 1.3 }}>{role}</Typography> : null}
    </Box>
  );
}

function PaletteSection() {
  const t = useTokens();
  const roles = [
    { color: t.action.primary, name: 'Akcent', role: 'Główne akcje, aktywne elementy, kluczowe wartości' },
    { color: t.action.primarySoft, name: 'Akcent (jasny)', role: 'Hover, podświetlenia, delikatne tła' },
    { color: t.tone.success.fill, name: 'Sukces', role: 'Pozytywne stany (np. wykonano, poprawa)' },
    { color: t.tone.info.fill, name: 'Informacja', role: 'Neutralne wyróżnienia (np. zaplanowano, wskazówki)' },
    { color: t.tone.warning.fill, name: 'Ostrzeżenie', role: 'Uwaga, obciążenie, zbliżony limit' },
    { color: t.tone.error.fill, name: 'Krytyczny', role: 'Problemy (np. przeciążenie, błąd)' },
  ];
  const neutrals = [
    { color: t.canvas, name: 'Tło główne' },
    { color: t.surfaceElevated, name: 'Powierzchnia' },
    { color: t.surfaceMuted, name: 'Powierzchnia +' },
    { color: t.surfaceBorder, name: 'Obramowanie' },
    { color: t.chart.tooltipText, name: 'Tekst główny' },
    { color: t.chart.tick, name: 'Tekst pomocniczy' },
  ];
  return (
    <Panel title="Paleta kolorów (ciemny motyw)" description="Kolory systemowe i ich role w interfejsie.">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', columnGap: 0.5, rowGap: 2 }}>
        {roles.map((r) => <Swatch key={r.name} hex={r.color} {...r} />)}
        {neutrals.map((r) => <Swatch key={r.name} hex={r.color} small {...r} />)}
      </Box>
    </Panel>
  );
}

export const Palette: Story = reference(crop1('palette'), () => <PaletteSection />);

// --- Typography ------------------------------------------------------------------------------------------------

const TYPE_SCALE = [
  { variant: 'h1', label: 'H1', size: '48 px / 700', use: 'Główny tytuł ekranu (np. Dzisiaj)', sample: 'H1. Nagłówek ekranu' },
  { variant: 'h2', label: 'H2', size: '32 px / 700', use: 'Tytuł sekcji (np. Rekomendacja dnia)', sample: 'H2. Tytuł sekcji' },
  { variant: 'h3', label: 'H3', size: '24 px / 700', use: 'Tytuły kart i modułów', sample: 'H3. Tytuł karty' },
  { variant: 'h4', label: 'H4', size: '18 px / 600', use: 'Podtytuły, nagłówki bloków', sample: 'H4. Tytuł mniejszej sekcji' },
  { variant: 'body1', label: 'Body', size: '16 px / 400', use: 'Podstawowy tekst, opisy', sample: 'Body.  Tekst podstawowy' },
  { variant: 'body2', label: 'Body S', size: '14 px / 400', use: 'Tekst pomocniczy, etykiety', sample: 'Body S. Tekst pomocniczy' },
  { variant: 'caption', label: 'Caption', size: '12 px / 600', use: 'Metadane, sekcje narzędzi (np. REKOMENDACJA DNIA)', sample: 'Caption. Etykieta / metadane' },
] as const;

function TypographySection() {
  const t = useTokens();
  return (
    <Panel title="Typografia" description="Skala typograficzna, rozmiary, wagi i zastosowanie.">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 4, mt: -1 }}>
        <Stack spacing={0.5} sx={{ whiteSpace: 'nowrap' }}>
          {TYPE_SCALE.map((s) => (
            <Typography key={s.label} variant={s.variant} component="p" sx={s.variant === 'caption' ? { color: t.action.primaryInk, fontSize: '0.9375rem', fontWeight: 500 } : s.variant.startsWith('body') ? { color: s.variant === 'body2' ? 'text.secondary' : 'text.primary' } : undefined}>
              {s.sample}
            </Typography>
          ))}
        </Stack>
        <Box component="table" sx={{ borderCollapse: 'collapse', alignSelf: 'start', whiteSpace: 'nowrap', '& th, & td': { pr: 3, textAlign: 'left', py: 0.5, borderBottom: `1px solid ${t.panel.divider}` }, '& th': { fontWeight: 600, fontSize: '0.8125rem', pb: 1 } }}>
          <thead><tr><th>Styl</th><th>Rozmiar / waga</th><th>Zastosowanie</th></tr></thead>
          <tbody>
            {TYPE_SCALE.map((s) => (
              <tr key={s.label}>
                <Typography component="td" variant="body2" sx={{ fontWeight: 700 }}>{s.label}</Typography>
                <Typography component="td" variant="body2">{s.size}</Typography>
                <Typography component="td" variant="body2" sx={{ fontSize: s.label === 'Caption' ? '0.75rem' : undefined }}>{s.use}</Typography>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Panel>
  );
}

// the sheet draws its specimens smaller than its own table (H1 ≈ 34 px); the story renders the table's sizes
export const Typography_: Story = reference(crop1('typography'), () => <TypographySection />, true);

// --- Panel ------------------------------------------------------------------------------------------------------

function PanelsSection() {
  return (
    <Panel title="Panel (karta) – warianty" description="Podstawowy kontener treści z nagłówkiem i akcją.">
      <Stack spacing={2}>
        <Panel
          variant="inset"
          headingComponent="h3"
          icon={<BarChartRoundedIcon />}
          iconTone="primary"
          title="Stan treningowy"
          description="Obciążenie, zmęczenie i forma."
          action={<Button size="small" variant="text" endIcon={<EastRoundedIcon />}>Szczegóły</Button>}
        >
          <Box sx={(theme) => ({ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', mt: 1, '& > * + *': { borderLeft: `1px solid ${theme.tokens.panel.divider}`, pl: 2.5 } })}>
            <Metric variant="kpi" label="CTL" value="73" badge={<Delta tone="success">+6</Delta>} />
            <Metric variant="kpi" label="ATL" value="82" badge={<Delta tone="primary">+12</Delta>} />
            <Metric variant="kpi" label="TSB" value="−9" />
          </Box>
        </Panel>
        <Panel variant="inset" headingComponent="h3" title="Wiersz dzielony (w panelu)" description="Lista z kluczowymi informacjami.">
          <StatusList>
            <StatusRow icon={<TimerOutlinedIcon />} label="Czas treningu" to="/history">1:37:12</StatusRow>
            <StatusRow icon={<LandscapeOutlinedIcon />} label="Przewyższenie" to="/history">480 m</StatusRow>
          </StatusList>
        </Panel>
      </Stack>
    </Panel>
  );
}

export const Panels: Story = reference(crop2('panels'), () => <PanelsSection />);

// --- Buttons ----------------------------------------------------------------------------------------------------

function ButtonsSection() {
  return (
    <Panel title="Przyciski" description="Główne akcje, akcje drugorzędne i przyciski ikonowe.">
      <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Stack spacing={1.25} sx={{ alignItems: 'center' }}>
          <Button variant="contained" startIcon={<PlayArrowRoundedIcon />}>Uruchom na trenażerze</Button>
          <Caption>{'Główny\n(akcent)'}</Caption>
        </Stack>
        <Stack spacing={1.25} sx={{ alignItems: 'center' }}>
          <Button variant="outlined" startIcon={<CalendarTodayOutlinedIcon />}>Zaplanuj inaczej</Button>
          <Caption>{'Drugorzędny\n(bez wypełnienia)'}</Caption>
        </Stack>
        <Stack spacing={1.25} sx={{ alignItems: 'center' }}>
          <Stack direction="row" spacing={1.75}>
            <RoundAction variant="outline" size="md" aria-label="Dodaj do ulubionych" icon={<StarBorderRoundedIcon />} />
            <RoundAction variant="outline" size="md" aria-label="Więcej akcji" icon={<MoreHorizRoundedIcon />} />
          </Stack>
          <Caption>{'Ikonowy\n(różne akcje)'}</Caption>
        </Stack>
      </Stack>
    </Panel>
  );
}

export const Buttons: Story = reference(crop1('buttons'), () => <ButtonsSection />);

// --- Chips ------------------------------------------------------------------------------------------------------

function ChipsSection() {
  return (
    <Panel title="Chipy (tagi i statusy)" description="Kompaktowe etykiety do filtrowania i oznaczania statusu.">
      <Stack spacing={1.75}>
        <Stack direction="row" spacing={2}>
          <StatusPill variant="solid" tone="primary" label="Wszystkie" />
          <StatusPill variant="outline" tone="primary" label="Tempo" />
          <StatusPill variant="outline" tone="primary" label="Sweet Spot" />
        </Stack>
        <Stack direction="row" spacing={2.5}>
          <StatusPill tone="success" icon={<CheckCircleOutlineRoundedIcon />} label="Wykonany" />
          <StatusPill tone="info" dot label="Zaplanowany" />
          <StatusPill tone="neutral" dot label="Brak danych" />
        </Stack>
      </Stack>
    </Panel>
  );
}

export const Chips: Story = reference(crop1('chips'), () => <ChipsSection />);

// --- List row ---------------------------------------------------------------------------------------------------

function ListRowSection() {
  return (
    <Panel title="Wiersz listy (status)" description="Wiersz w listach (np. trening, przejazd) z kluczowymi informacjami i statusem.">
      <StatusList variant="cards">
        <StatusRow icon={<DirectionsBikeRoundedIcon />} label="Morning Ride" description="10.11.2026  •  34,4 km  •  1:37:12" to="/history/1">
          <StatusPill tone="success" icon={<CheckCircleOutlineRoundedIcon />} label="Wykonany" />
        </StatusRow>
      </StatusList>
    </Panel>
  );
}

export const ListRow: Story = reference(crop1('listRow'), () => <ListRowSection />);

// --- G2: tabs, check-in, search, select --------------------------------------------------------------------------

function TabsSection() {
  const [value, setValue] = useState('compare');
  return (
    <Panel title="Zakładki (navigation tabs)" description="Nawigacja w obrębie ekranu.">
      <SegmentedTabs ariaLabel="Widok analizy" value={value} onChange={setValue} items={[
        { value: 'compare', label: 'Porównaj', icon: <CompareArrowsRoundedIcon /> },
        { value: 'load', label: 'Obciążenie', icon: <ShowChartRoundedIcon /> },
        { value: 'power', label: 'Moc', icon: <TrendingUpRoundedIcon /> },
        { value: 'form', label: 'Forma dnia', icon: <EventNoteOutlinedIcon /> },
      ]} />
    </Panel>
  );
}

export const Tabs: Story = reference(crop1('tabs'), () => <TabsSection />);

function CheckInSection() {
  const [value, setValue] = useState<number | null>(4);
  return (
    <Panel title="Skala check-in (1–5)" description="Szybka ocena subiektywna (np. sen, nogi, motywacja).">
      <CheckInScale framed label="Sen" value={value} onChange={setValue} />
    </Panel>
  );
}

export const CheckIn: Story = reference(crop1('checkIn'), () => <CheckInSection />);

function SearchSection() {
  const [value, setValue] = useState('');
  return (
    <Panel title="Pole wyszukiwania" description="Wyszukiwanie aktywności, sesji, tras i innych danych.">
      <SearchField value={value} onChange={setValue} placeholder="Szukaj aktywności, tras, sesji..." />
    </Panel>
  );
}

export const Search: Story = reference(crop1('search'), () => <SearchSection />);

function SelectSection() {
  const [value, setValue] = useState('6w');
  return (
    <Panel title="Lista rozwijana (select)" description="Wybór z listy (np. zakres, trasa, okres).">
      <FilterSelect ariaLabel="Okres" icon={<EventNoteOutlinedIcon />} value={value} onChange={setValue}
        options={[{ value: '4w', label: 'Ostatnie 4 tygodnie' }, { value: '6w', label: 'Ostatnie 6 tygodni' }, { value: '12w', label: 'Ostatnie 12 tygodni' }]} />
    </Panel>
  );
}

export const Select: Story = reference(crop1('select'), () => <SelectSection />);

// --- G2: power thumb, gauge, band, rail ---------------------------------------------------------------------------

const TEMPO_2X20: PowerProfileSegment[] = [
  { durationSec: 240, level: 0.2, zone: 'Z1' }, { durationSec: 240, level: 0.38, zone: 'Z2' }, { durationSec: 360, level: 0.62, zone: 'Z2' },
  { durationSec: 900, level: 1, zone: 'Z3' }, { durationSec: 450, level: 0.62, zone: 'Z2' }, { durationSec: 900, level: 1, zone: 'Z3' },
  { durationSec: 360, level: 0.62, zone: 'Z2' }, { durationSec: 240, level: 0.38, zone: 'Z2' }, { durationSec: 240, level: 0.2, zone: 'Z1' },
];

function ProfileThumbSection() {
  return (
    <Panel title="Miniatura profilu mocy" description="Skrócony profil treningu z kolorami stref.">
      <PowerProfileThumb ariaLabel="Tempo 2×20, 75 min" segments={TEMPO_2X20} height={40} />
    </Panel>
  );
}

export const ProfileThumb: Story = reference(crop1('profileThumb'), () => <ProfileThumbSection />);

function GaugeSection() {
  return (
    <Panel title="Wskaźnik gotowości" description="Ocena gotowości do treningu.">
      <Stack direction="row" spacing={2.5}>
        <ReadinessGauge value={78} label="Gotowość" emptyLabel="Brak oceny"><StatusPill tone="success" label="Dobra" /></ReadinessGauge>
        <ReadinessGauge value={null} label="Gotowość" emptyLabel="Brak oceny" />
      </Stack>
    </Panel>
  );
}

export const Gauge: Story = reference(crop1('gauge'), () => <GaugeSection />);

const WAVE = [40, 44, 52, 47, 41, 45, 55, 50, 44, 48, 58, 63, 56, 49, 53, 60, 52, 46, 50, 43, 39];

function BandSection() {
  return (
    <Panel title="Pasmo wysokości" description="Profil wysokości/terenu w czasie lub na dystansie.">
      <ProfileBand values={WAVE} markerIndex={11} height={58} ariaLabel="Profil wysokości trasy" />
    </Panel>
  );
}

export const Band: Story = reference(crop1('band'), () => <BandSection />);

function railItems(prefix: string): IconRailItem[][] {
  return [[
    { key: 'home', label: 'Dzisiaj', to: `/${prefix}/home`, icon: <HomeOutlinedIcon /> },
    { key: 'rides', label: 'Przejazdy', to: `/${prefix}/rides`, icon: <DirectionsBikeOutlinedIcon /> },
    { key: 'analysis', label: 'Analiza', to: `/${prefix}/analysis`, icon: <BarChartOutlinedIcon /> },
    { key: 'tools', label: 'Narzędzia', to: `/${prefix}/tools`, icon: <HandymanOutlinedIcon /> },
  ]];
}

function RailSection() {
  const t = useTokens();
  // the sheet's hover column: the rail's own hover tile, forced on for the reference
  const hover = { '& a[href="/hover/rides"]': { bgcolor: t.surfaceBorder } };
  const columns = [
    { key: 'default', caption: 'Domyślny\n(bez interakcji)', sx: {} },
    { key: 'hover', caption: 'Najechanie\n(hover)', sx: hover },
    { key: 'active', caption: 'Aktywny\n(bieżąca sekcja)', sx: {} },
  ];
  return (
    <Panel title="Pasek nawigacji (wąski)" description="Stała, pionowa nawigacja do głównych sekcji aplikacji.">
      <Stack direction="row" sx={{ justifyContent: 'space-around' }}>
        {columns.map((c) => (
          <Stack key={c.key} spacing={0.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 56, display: 'flex', justifyContent: 'center', borderRadius: '12px', background: `linear-gradient(180deg, ${alpha(t.canvas, 0.55)}, transparent 90%)`, '& nav': { py: 0, gap: 0, width: 'auto' }, '& nav > div': { gap: 0.25, py: 0.5 }, ...c.sx }}>
              <IconRail ariaLabel={`Nawigacja: ${c.key}`} groups={railItems(c.key)} />
            </Box>
            <Caption>{c.caption}</Caption>
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}

export const Rail: Story = { ...reference(crop1('rail'), () => <RailSection />), parameters: { mockup: crop1('rail'), route: '/active/rides' } };

// --- G3: sheet 2 sections -----------------------------------------------------------------------------------------

export const TopBar: Story = reference(crop2('topBar'), () => <TopBarSection />);
export const RailStates: Story = { ...reference(crop2('railStates'), () => <RailStatesSection />), parameters: { mockup: crop2('railStates'), route: '/rides' } };
export const KeyNumbers: Story = reference(crop2('keyNumbers'), () => <KeyNumbersSection />);
export const Stream: Story = reference(crop2('stream'), () => <StreamSection />);
export const Zones: Story = reference(crop2('zones'), () => <ZonesSection />);
export const CompareTable: Story = reference(crop2('compareTable'), () => <CompareTableSection />);
export const Segments: Story = reference(crop2('segments'), () => <SegmentsSection />);
export const Calendar: Story = reference(crop2('calendar'), () => <CalendarSection />);
export const WorkoutTile_: Story = reference(crop2('workoutTile'), () => <WorkoutTileSection />);
export const Player: Story = reference(crop2('player'), () => <PlayerSection />);

// --- Whole sheets (1:1 at the mockup viewport) --------------------------------------------------------------------

/** Places each section at its crop rectangle on a 1585×992 canvas, so the overlay compares the whole sheet at once. */
function SheetCanvas({ sections, children }: { sections: Array<[MockupCrop, () => ReactNode]>; children?: ReactNode }) {
  return (
    <Box sx={{ position: 'relative', width: 1585, height: 992 }}>
      {children}
      {sections.map(([crop, render]) => {
        const [x, y, w, h] = crop.rect;
        return <Box key={`${x},${y}`} sx={{ position: 'absolute', left: x, top: y, width: w, minHeight: h, display: 'flex', '& > *': { flex: 1 } }}>{render()}</Box>;
      })}
    </Box>
  );
}

function SheetHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <Stack direction="row" spacing={3} sx={{ position: 'absolute', left: 32, right: 24, top: 12, alignItems: 'center' }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', pr: 3, borderRight: (theme) => `1px solid ${theme.tokens.surfaceStrongBorder}` }}>
        <Box sx={{ width: 46, height: 46, borderRadius: '12px', background: (theme) => theme.tokens.gradients.action }} />
        <Box>
          <Typography variant="body1" sx={{ fontWeight: 800, textTransform: 'uppercase' }}>Training Lab</Typography>
          <Typography variant="body2">Design System</Typography>
        </Box>
      </Stack>
      <Box sx={{ flex: 1 }}>
        <Typography variant="h2" component="h1" sx={{ lineHeight: 1.1 }}>{title}</Typography>
        <Typography variant="body1">{subtitle}</Typography>
      </Box>
      <StatusPill variant="outline" label="v1.0" />
      <Typography variant="body1">Do wdrożenia</Typography>
    </Stack>
  );
}

const SHEET_1_SECTIONS: Array<[MockupCrop, () => ReactNode]> = [
  [crop1('rail'), () => <RailSection />], [crop1('gauge'), () => <GaugeSection />], [crop1('band'), () => <BandSection />],
  [crop1('listRow'), () => <ListRowSection />], [crop1('buttons'), () => <ButtonsSection />], [crop1('tabs'), () => <TabsSection />],
  [crop1('chips'), () => <ChipsSection />], [crop1('checkIn'), () => <CheckInSection />], [crop1('search'), () => <SearchSection />],
  [crop1('select'), () => <SelectSection />], [crop1('profileThumb'), () => <ProfileThumbSection />],
  [crop1('typography'), () => <TypographySection />], [crop1('palette'), () => <PaletteSection />],
];

const SHEET_2_SECTIONS: Array<[MockupCrop, () => ReactNode]> = [
  [crop2('topBar'), () => <TopBarSection />], [crop2('railStates'), () => <RailStatesSection />], [crop2('panels'), () => <PanelsSection />],
  [crop2('keyNumbers'), () => <KeyNumbersSection />], [crop2('stream'), () => <StreamSection />], [crop2('zones'), () => <ZonesSection />],
  [crop2('compareTable'), () => <CompareTableSection />], [crop2('segments'), () => <SegmentsSection />], [crop2('calendar'), () => <CalendarSection />],
  [crop2('workoutTile'), () => <WorkoutTileSection />], [crop2('player'), () => <PlayerSection />],
];

const sheet = (src: string): MockupCrop => ({ src, rect: [0, 0, 1585, 992] });

export const Sheet1: Story = {
  parameters: { mockup: sheet(SHEET_1), layout: 'fullscreen', route: '/active/rides' },
  globals: { viewport: { value: 'mockup' } },
  render: () => (
    <SheetCanvas sections={SHEET_1_SECTIONS}>
      <SheetHeader title="Arkusz komponentów" subtitle="Zestaw kluczowych komponentów interfejsu w stylu Training Lab (ciemny motyw)." />
    </SheetCanvas>
  ),
};

export const Sheet2: Story = {
  parameters: { mockup: sheet(SHEET_2), layout: 'fullscreen', route: '/rides' },
  globals: { viewport: { value: 'mockup' } },
  render: () => (
    <SheetCanvas sections={SHEET_2_SECTIONS}>
      <SheetHeader title="Arkusz komponentów – cz. 2" subtitle="Dodatkowe komponenty i stany interfejsu Training Lab (ciemny motyw)." />
    </SheetCanvas>
  ),
};
