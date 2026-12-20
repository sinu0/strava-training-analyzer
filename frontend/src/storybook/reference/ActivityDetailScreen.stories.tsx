import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import ActivityRoutePreview from '@/features/history/activity/ActivityRoutePreview';
import { buildActivityDetailModel } from '@/features/history/activityDetailModel';
import ActivityDetailView, { type DetailTab } from '@/features/history/ActivityDetailView';
import { historyMessages } from '@/features/history/messages';
import type { ActivityStreams, ActivityV2Detail } from '@/features/history/types';
import { DEMO_POLYLINE } from '@/storybook/fixtures/history';
import type { MatchedRideSummary } from '@/types/matchedRides';
import type { ActivitySegments } from '@/types/segments';
import { Page } from '@/ui';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The ride detail template in the real shell at the mockup viewport, overlay on `docs/design/redesign/activity-detail.webp`.
 * The mockup has no top bar, so the crop starts 64 px above the image: the content lines up, the rail sits 64 px lower.
 */
const meta = {
  title: 'Reference/Screens/Activity detail',
  parameters: { layout: 'fullscreen', route: '/activities/morning-ride', mockup: { src: 'redesign/activity-detail.webp', rect: [0, -64, 1585, 1056] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const ID = 'morning-ride';

const ACTIVITY: ActivityV2Detail = {
  id: ID, externalId: '1', source: 'STRAVA', sportType: 'Ride', name: 'Morning Ride',
  description: 'Równe tempo, solidne podjazdy i lepsza efektywność niż ostatnio na tej trasie.',
  startedAt: '2026-09-06T08:49:00Z', movingTimeSec: 5832, distanceM: 34_400, elevationGainM: 480, avgHeartrate: 133, maxHeartrate: 158,
  deviceWatts: true, avgPowerW: 150, maxPowerW: 268, avgCadence: 72, maxCadence: 98,
  metrics: [
    { name: 'training_stress_score', numericValue: 63 },
    { name: 'intensity_factor', numericValue: 0.72 },
    { name: 'normalized_power', numericValue: 167 },
    { name: 'variability_index', numericValue: 1.12 },
    { name: 'efficiency_factor', numericValue: 1.26 },
    { name: 'aerobic_decoupling', numericValue: 2.4 },
    { name: 'time_in_zones', structuredValue: { powerZoneSeconds: { Z1: 3276, Z2: 1636, Z3: 475, Z4: 330, Z5: 55, Z6: 0, Z7: 0 } } },
  ],
  trainingEffect: { primaryBenefit: 'ENDURANCE' } as ActivityV2Detail['trainingEffect'],
};

// deterministic noise so the reference renders the same every time
const wobble = (i: number) => Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 4.1414) * 0.3 + Math.sin(i * 0.7) * 0.2;
const N = 1000;
const time = Array.from({ length: N }, (_, i) => Math.round((i * 5832) / (N - 1)));
const STREAMS: ActivityStreams = {
  series: ['power', 'heartrate', 'cadence', 'altitude', 'velocity'], originalPoints: 5832, returnedPoints: N, resolution: '1000', time,
  power: time.map((_, i) => Math.round(150 + Math.sin(i / 37) * 22 + wobble(i) * 38)),
  heartrate: time.map((_, i) => Math.round(133 + Math.sin(i / 45) * 9 + wobble(i + 3) * 3)),
  cadence: time.map((_, i) => Math.round(72 + Math.sin(i / 30) * 8 + wobble(i + 7) * 4)),
  altitude: time.map((_, i) => Math.round(250 + Math.sin(i / 140) * 40 + Math.sin(i / 60) * 20)),
  velocity: time.map((_, i) => Number((5.9 + wobble(i + 11) * 1.2).toFixed(2))),
};

const ride = (activityId: string, startedAt: string, speed: number, sec: number, power: number, np: number, intensity: number, hr: number) => ({
  activityId, activityName: 'Morning Ride', startedAt, averageSpeedKmh: speed, movingTimeSec: sec, averagePowerW: power, normalizedPowerW: np,
  intensityFactor: intensity, averageHeartrate: hr, similarityPercent: 97,
});
const MATCHED: MatchedRideSummary = {
  routeGroupId: 'route-1', routeFamilyId: 'family-1', rideCount: 3, currentRank: 1, similarityPercent: 97, currentSpeedKmh: 21.2,
  changeFromPreviousKmh: 0.6, changeFromAverageKmh: 0.5, changeFromRecordKmh: 0, changeFromPreviousBestKmh: 0.6, newRecord: true, directionVariant: 'SAME',
  trend: [
    ride('ride-2', '2026-07-02T08:30:00Z', 20.4, 6080, 142, 158, 0.68, 135),
    ride('ride-1', '2026-08-24T08:30:00Z', 20.6, 6005, 146, 162, 0.68, 134),
    ride(ID, '2026-09-06T08:49:00Z', 21.2, 5832, 150, 167, 0.72, 133),
  ],
};

const effort = (n: number, segmentName: string, distanceM: number, elapsedTimeSec: number, extra: object) => ({
  id: `effort-${n}`, segmentId: n, segmentName, activityId: ID, startedAt: ACTIVITY.startedAt, sequence: n, distanceM, elapsedTimeSec,
  personalRank: 2, recordAtTime: false, ...extra,
});
const SEGMENTS: ActivitySegments = {
  activityId: ID, availability: 'AVAILABLE', backfillStatus: 'COMPLETED', personalBestConfirmed: true,
  efforts: [
    effort(1, 'Wola – Januszowice', 2600, 468, { averagePowerW: 260, recordAtTime: true, previousBestElapsedTimeSec: 480, personalRank: 1 }),
    effort(2, 'Dłubnia – podjazd', 1900, 381, { averagePowerW: 273, recordAtTime: true, previousBestElapsedTimeSec: 399, personalRank: 1 }),
    effort(3, 'Zielonki – zjazd', 3400, 302, { differenceToBestSec: 0 }),
    effort(4, 'Michałowice – Kraków', 6100, 1012, { averagePowerW: 151, differenceToBestSec: 41, personalRank: 3 }),
  ],
};

function Screen({ initialTab = 'overview' }: { initialTab?: DetailTab }) {
  const [tab, setTab] = useState<DetailTab>(initialTab);
  const model = buildActivityDetailModel({ activity: ACTIVITY, streams: STREAMS, matched: MATCHED, segments: SEGMENTS, t: historyMessages.t, locale: 'pl-PL' });
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/activities/:id" element={(
          <Page maxWidth={1480} breadcrumbs={[{ label: 'Historia', href: '/activities' }, { label: ACTIVITY.name }]}>
            <ActivityDetailView
              model={model}
              tab={tab}
              onTabChange={setTab}
              map={<ActivityRoutePreview activityName={ACTIVITY.name} summaryPolyline={DEMO_POLYLINE} height="100%" priority />}
            />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Overview: Story = { render: () => <Screen /> };
export const Analysis: Story = { render: () => <Screen initialTab="analysis" /> };
export const Compare: Story = { render: () => <Screen initialTab="compare" /> };
