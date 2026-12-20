import { Box } from '@mui/material';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import WeatherAlgorithmPanel from '@/features/weather/components/WeatherAlgorithmPanel';
import { weatherMessages } from '@/features/weather/messages';
import { buildWeatherModel, type WeatherModelInput } from '@/features/weather/weatherModel';
import WeatherView from '@/features/weather/WeatherView';
import { weatherGradient } from '@/storybook/fixtures/weatherScreens';
import { Page } from '@/ui';
import { localDate } from '@/utils/localDate';
import { defaultWeatherScoringProfile } from '@/utils/weatherScoring';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The weather studio in the real shell at the mockup viewport (no mockup: the Today hero + list pattern): `WeatherView`
 * takes props only, the model is built from the fixture with the real `buildWeatherModel`. The Leaflet map is a
 * placeholder box here (tiles need network); the real page passes `WeatherStudioMap`.
 */
const meta = {
  title: 'Reference/Screens/Weather',
  parameters: { layout: 'fullscreen', route: '/weather' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const selected = { lat: 50.0614, lon: 19.9366, label: 'Kraków' };

function Screen({ data }: { data: Pick<WeatherModelInput, 'point' | 'active'> }) {
  const none = () => undefined;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/weather" element={(
          <Page maxWidth={1480}>
            <WeatherView
              model={buildWeatherModel({ ...data, selected, today: localDate(), t: weatherMessages.t })}
              map={<Box role="region" aria-label="Mapa" sx={{ height: 420 }} />}
              algorithm={<WeatherAlgorithmPanel profile={defaultWeatherScoringProfile} onChange={none} />}
              onManageLocations={none} onRefresh={none} onSaveLocation={none}
            />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Studio: Story = { render: () => <Screen data={{ point: weatherGradient(), active: weatherGradient() }} /> };

/** The point forecast still loading. */
export const Loading: Story = { render: () => <Screen data={{}} /> };
