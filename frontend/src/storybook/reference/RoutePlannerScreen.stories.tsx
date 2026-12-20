import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { routePlannerControlsMessages } from '@/components/route-planner/messages';
import RouteMap from '@/features/routes/map/RouteMap';
import RoutePlannerView from '@/features/routes/RoutePlannerView';
import { elevationPoints, plannerState, routePolyline, routeWaypoints } from '@/storybook/fixtures/route';
import { ElevationProfile, Page } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** The route planner in the real shell at the mockup viewport; no mockup of its own, it follows the ride detail. */
const meta = {
  title: 'Reference/Screens/Route planner',
  parameters: { layout: 'fullscreen', route: '/routes' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const noop = () => undefined;

function Screen({ drawn = true }: { drawn?: boolean }) {
  const tr = routePlannerControlsMessages.useT();
  const planner = plannerState(drawn ? {} : { waypoints: [], routeName: '', savedRoutes: [] });
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/routes" element={(
          <Page maxWidth={1480}>
            <RoutePlannerView
              planner={planner}
              map={(
                <RouteMap waypoints={drawn ? routeWaypoints : []} polyline={drawn ? routePolyline : []} mapVariant="standard" weatherStops={[]}
                  showWeather={false} showCycleRoutes={false} highlightIdx={null} generatedAlternatives={[]} selectedAlternativeIndex={0}
                  createRoutePending={false} onAddWaypoint={noop} onMoveWaypoint={noop} onRemoveWaypoint={noop} onCycleAlternative={noop}
                  onSelectAlternative={noop} onSaveAlternative={noop} />
              )}
              elevation={<ElevationProfile points={drawn ? elevationPoints : []} emptyLabel={tr('elevationProfile.emptyHint')} elevationLabel={tr('elevationProfile.elevation')} onHover={noop} />}
            />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Planned: Story = { render: () => <Screen /> };

/** First visit: nothing drawn, no saved routes. */
export const Empty: Story = { render: () => <Screen drawn={false} /> };

export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
