import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { buildMatchedRidesModel } from '@/features/matched-rides/matchedRidesModel';
import MatchedRidesView from '@/features/matched-rides/MatchedRidesView';
import { DEMO_ROUTE_GROUP_ID, routeGroupDetail } from '@/storybook/fixtures/matchedRides';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** Matched rides of one route in the real shell at the mockup viewport; no mockup of its own, it follows the history list. */
const meta = {
  title: 'Reference/Screens/Matched rides',
  parameters: { layout: 'fullscreen', route: `/matched-rides/${DEMO_ROUTE_GROUP_ID}` },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen({ rides = routeGroupDetail.rides }: { rides?: typeof routeGroupDetail.rides }) {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/matched-rides/:routeGroupId" element={(
          <MatchedRidesView model={buildMatchedRidesModel({ ...routeGroupDetail, rideCount: rides.length, rides }, 'pl-PL')} onBack={() => undefined} />
        )} />
      </Route>
    </Routes>
  );
}

/** The latest ride against the previous one, the average and the record. */
export const Default: Story = { render: () => <Screen /> };

/** The latest ride beat every earlier one. */
export const Record: Story = { render: () => <Screen rides={routeGroupDetail.rides.slice(0, 9)} /> };

export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
