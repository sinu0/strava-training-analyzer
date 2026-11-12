import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import FormatListBulletedRoundedIcon from '@mui/icons-material/FormatListBulletedRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import { Box, Stack, Typography } from '@mui/material';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { toHistoryRows } from '@/features/history/historyModel';
import HistoryView from '@/features/history/HistoryView';
import { demoPolyline } from '@/storybook/fixtures/activity';
import type { ActivitySummary } from '@/types/activity';
import { FilterSelect, ToggleGroup } from '@/ui';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/** The history template in the real shell at the mockup viewport, overlay on `docs/design/redesign/v2/history.webp`. */
const meta = {
  title: 'Reference/Screens/History',
  parameters: { layout: 'fullscreen', route: '/activities', mockup: { src: 'redesign/v2/history.webp', rect: [0, 0, 1586, 992] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const ride = (id: number, name: string, startedAt: string, km: number, sec: number, w: number, hr: number, elev: number, score: number,
  benefit: string, segments = 0, records = 0, virtual = false): ActivitySummary => ({
  id: `ride-${id}`, externalId: String(id), sportType: virtual ? 'VirtualRide' : 'Ride', name, startedAt, movingTimeSec: sec, distanceM: km * 1000,
  elevationGainM: elev, avgHeartrate: hr, avgPowerW: w, avgSpeedMs: null, calories: null, summaryPolyline: virtual ? null : demoPolyline,
  primaryBenefit: benefit, trainingScore: score, segmentCount: segments, newRecordCount: records,
});

const RIDES = [
  ride(1, 'Poranna jazda', '2026-11-10T09:49:00Z', 34.4, 5832, 150, 133, 480, 78, 'TEMPO', 2, 1),
  ride(2, 'Pętla Skawina', '2026-11-08T08:12:00Z', 62.8, 8285, 168, 142, 780, 81, 'ENDURANCE', 4, 1),
  ride(3, 'Podjazd Przegorzały', '2026-11-06T16:26:00Z', 41.3, 6150, 176, 156, 640, 86, 'SWEET_SPOT', 3, 2),
  ride(4, 'Zwift Sweet Spot 3×12', '2026-11-04T19:03:00Z', 49.2, 5400, 209, 158, 0, 80, 'SWEET_SPOT', 0, 0, true),
  ride(5, 'Lasek Wolski – pętla', '2026-11-02T09:17:00Z', 28.9, 4364, 145, 129, 390, 70, 'ENDURANCE', 2),
  ride(6, 'Tempo 2×20', '2026-10-31T18:36:00Z', 54.1, 4500, 205, 156, 0, 84, 'TEMPO', 0, 0, true),
  ride(7, 'Rudawa – Zabierzów', '2026-10-28T08:22:00Z', 57.6, 7597, 163, 139, 710, 76, 'ENDURANCE', 5, 1),
  ride(8, 'Kopiec Kościuszki – interwały', '2026-10-25T09:03:00Z', 38.7, 5291, 181, 160, 560, 83, 'VO2MAX', 3, 1),
];

function Screen() {
  const filters = (
    <>
      <Box sx={{ width: 356 }}>
        <FilterSelect label="Sport" ariaLabel="Sport" icon={<DirectionsBikeOutlinedIcon />} value="" onChange={() => undefined}
          options={[{ value: '', label: 'Kolarstwo (wszystkie)' }]} />
      </Box>
      <Box sx={{ width: 346 }}>
        <FilterSelect label="Zakres dat" ariaLabel="Zakres dat" icon={<EventNoteOutlinedIcon />} value="custom" onChange={() => undefined}
          options={[{ value: 'custom', label: '1.10.2026 – 11.11.2026' }]} />
      </Box>
    </>
  );
  const views = (
    <ToggleGroup variant="segmented" ariaLabel="Sposób prezentacji historii" value="list" onChange={() => undefined} items={[
      { value: 'list', label: 'Lista', icon: <FormatListBulletedRoundedIcon /> },
      { value: 'calendar', label: 'Kalendarz', icon: <CalendarMonthOutlinedIcon /> },
      { value: 'map', label: 'Mapa', icon: <MapOutlinedIcon /> },
    ]} />
  );
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/activities" element={(
          <HistoryView
            title="Historia treningów"
            subtitle="Przeglądaj wszystkie aktywności, analizuj postępy i odnajduj kluczowe przejazdy."
            filters={filters}
            total={{ label: 'Znaleziono aktywności:', value: '188' }}
            views={views}
            rows={toHistoryRows(RIDES, 'pl-PL', 'Trenażer')}
            pagination={{
              summary: 'Wyniki 1–8 z 188', page: 1, count: 24, onChange: () => undefined,
              ariaLabel: (type, page) => `${type} ${page ?? ''}`,
              perPage: (
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Typography variant="body1">Wierszy na stronę</Typography>
                  <Box sx={{ width: 96 }}><FilterSelect ariaLabel="Wierszy na stronę" value="8" onChange={() => undefined} options={[{ value: '8', label: '8' }]} /></Box>
                </Stack>
              ),
            }}
          />
        )} />
      </Route>
    </Routes>
  );
}

export const List: Story = { render: () => <Screen /> };
