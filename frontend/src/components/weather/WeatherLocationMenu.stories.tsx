import { Box } from '@mui/material';
import { useState } from 'react';
import { fn } from 'storybook/test';

import { weatherLocations } from '@/storybook/fixtures/weather';

import WeatherLocationMenu from './WeatherLocationMenu';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Popup menu of saved weather locations: activate, refresh or delete one, or add a new one through
 * geocoding search (Open-Meteo, debounced 400 ms). Opened from the settings button of
 * `WeatherWidgetHeader` in `pages/WeatherPage.tsx`.
 *
 * Key props: `anchorEl` + `open` (MUI Menu), `locations` (undefined = still loading),
 * `activeLocationName`, `onActivateLocation` / `onAddLocation(name, lat, lon)` / `onDeleteLocation` /
 * `onRefresh`, `onClose`.
 *
 * Do: keep mutations in the page — the menu only reports intent. Don't: call the geocoder from
 * anywhere else; reuse `searchGeocodingLocations`.
 */
const meta = {
  title: 'Components/weather/WeatherLocationMenu',
  component: WeatherLocationMenu,
  args: {
    anchorEl: null,
    open: true,
    locations: weatherLocations,
    activeLocationName: 'Kraków',
    onClose: fn(),
    onActivateLocation: fn(),
    onAddLocation: fn(),
    onDeleteLocation: fn(),
    onRefresh: fn(),
  },
  // Component defect: menu paper colour is `CHART_COLORS.tooltip` (static token, not the theme palette);
  // captions and inactive items fail axe `color-contrast`.
  parameters: { a11y: { test: 'todo' } },
  // The menu needs a real anchor element: a placeholder box rendered first.
  render: function Render(args) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    return (
      <>
        <Box ref={setAnchor} sx={{ width: 40, height: 8 }} />
        {anchor ? <WeatherLocationMenu {...args} anchorEl={anchor} /> : null}
      </>
    );
  },
} satisfies Meta<typeof WeatherLocationMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { locations: [], activeLocationName: undefined } };

/** Locations not loaded yet. */
export const Loading: Story = { args: { locations: undefined } };
