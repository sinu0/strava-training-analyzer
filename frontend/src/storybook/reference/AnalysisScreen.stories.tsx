import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import { Box, Stack } from '@mui/material';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import AnalysisCompareView from '@/features/analysis/AnalysisCompareView';
import { buildCompareModel, rangeLabel, readPeriods } from '@/features/analysis/analysisModel';
import AnalysisView from '@/features/analysis/AnalysisView';
import { analysisPageMessages } from '@/features/analysis/messages';
import type { LoadAnalytics, PeriodComparison, PowerAnalytics } from '@/features/analysis/types';
import { FilterSelect, RoundAction, SegmentedTabs } from '@/ui';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/** The analysis compare template in the real shell at the mockup viewport, overlay on `docs/design/redesign/analysis-compare.webp`. */
const meta = {
  title: 'Reference/Screens/Analysis',
  parameters: { layout: 'fullscreen', route: '/analytics', mockup: { src: 'redesign/analysis-compare.webp', rect: [0, 0, 1586, 992] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const periods = readPeriods(new URLSearchParams('from=2026-08-20&to=2026-11-11'), '2026-11-11');

const comparison: PeriodComparison = {
  availability: 'AVAILABLE',
  period1: { ...periods.b, activityCount: 47, totalDistanceM: 1_412_000, totalTimeSec: 76 * 3600, totalElevationM: 12_840 },
  period2: { ...periods.a, activityCount: 41, totalDistanceM: 1_284_000, totalTimeSec: 67 * 3600, totalElevationM: 11_200 },
};

// CTL climbs through the period, ATL swings around it week by week
const load = ({ from, to }: { from: string; to: string }, start: number, end: number): LoadAnalytics => ({
  from, to, availability: 'AVAILABLE',
  points: Array.from({ length: 84 }, (_, i) => {
    const ctl = start + (end - start) * Math.sqrt(i / 83) + Math.sin(i / 5) * 1.5;
    const atl = ctl + 3 + Math.sin(i * 2.4) * 5 + Math.sin(i * 0.9) * 3;
    return { date: from, ctl: Math.round(ctl * 10) / 10, atl: Math.round(atl * 10) / 10, tsb: null, ctlDelta: null, atlDelta: null, tsbDelta: null };
  }),
});

const power = (efforts: Record<number, number>): PowerAnalytics => ({ from: '', to: '', availability: 'AVAILABLE', curve: { efforts, source: 'MEASURED' } });

const model = buildCompareModel({
  comparison, periods, t: analysisPageMessages.t, locale: 'pl-PL',
  loadA: load(periods.a, 45, 74), loadB: load(periods.b, 46, 90),
  powerA: power({ 3: 1210, 5: 1176, 10: 900, 15: 760, 30: 699, 60: 543, 120: 452, 300: 388, 600: 320, 1200: 258, 1800: 240, 3600: 218 }),
  powerB: power({ 3: 1300, 5: 1270, 10: 980, 15: 815, 30: 748, 60: 582, 120: 480, 300: 408, 600: 336, 1200: 273, 1800: 252, 3600: 229 }),
});

function Screen() {
  const periodControls = (
    <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
      <Box sx={{ width: 325 }}>
        <FilterSelect label="Okres A (bazowy)" ariaLabel="Okres A (bazowy)" icon={<FiberManualRecordIcon color="info" />} value="previous"
          valueLabel={rangeLabel(periods.a, 'pl-PL')} onChange={() => undefined} options={[{ value: 'previous', label: 'Poprzedni okres tej samej długości' }]} />
      </Box>
      <RoundAction variant="outline" shape="circle" size="md" aria-label="Zamień okresy A i B" icon={<SwapHorizRoundedIcon />} />
      <Box sx={{ width: 340 }}>
        <FilterSelect label="Okres B (porównywany)" ariaLabel="Okres B (porównywany)" icon={<FiberManualRecordIcon color="primary" />} value="84"
          valueLabel={rangeLabel(periods.b, 'pl-PL')} onChange={() => undefined} options={[{ value: '84', label: 'Ostatnie 12 tygodni' }]} />
      </Box>
    </Stack>
  );
  const tabs = (
    <SegmentedTabs ariaLabel="Widoki analizy" value="compare" onChange={() => undefined} items={[
      { value: 'compare', icon: <CompareArrowsOutlinedIcon />, label: 'Porównanie okresów' },
      { value: 'load', icon: <TimelineOutlinedIcon />, label: 'Obciążenie i regeneracja' },
      { value: 'power', icon: <BoltOutlinedIcon />, label: 'Moc' },
      { value: 'form', icon: <InsightsOutlinedIcon />, label: 'Forma dnia' },
      { value: 'fitness', icon: <MonitorHeartOutlinedIcon />, label: 'Sprawność' },
    ]} />
  );
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/analytics" element={(
          <AnalysisView eyebrow="Analiza" title="Laboratorium wydolności"
            description="Porównuj okresy, obserwuj obciążenie i analizuj moc bez ukrywania jakości danych."
            periods={periodControls} tabs={tabs}>
            <AnalysisCompareView model={model} />
          </AnalysisView>
        )} />
      </Route>
    </Routes>
  );
}

export const Compare: Story = { render: () => <Screen /> };
