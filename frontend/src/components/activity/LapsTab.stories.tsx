import { fn } from 'storybook/test';

import { demoLaps, demoLapsNoSensors, demoStreams } from '@/storybook/fixtures/activity';

import LapsTab from './LapsTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Laps of an activity: summary table, one expandable `LapCard` per lap (mini power/HR/speed chart,
 * best-power and best-NP badges, intensity class) and a compare mode for two laps. `LapCard` is
 * internal to this tab and covered here. Used by `features/history/ActivityDetailV2Page.tsx`.
 *
 * Props: `laps`, the activity streams (to draw lap charts and to derive missing lap indices),
 * `onHoverIndex` / `onSelectRange` to sync with the activity chart and map.
 *
 * Do: keep lap colours in `tokens.chart.intensity`. Don't: compute lap stats here — they come from the backend.
 */
const meta = {
  title: 'Components/activity/LapsTab',
  component: LapsTab,
  args: {
    laps: demoLaps,
    sportType: 'Ride',
    ...demoStreams,
    onHoverIndex: fn(),
    onSelectRange: fn(),
  },
  // a11y todo: LapCard's expand IconButton has no accessible name (button-name), and the small
  // intensity Chip labels miss 4.5:1 contrast in dark mode (color-contrast).
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof LapsTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No power meter or heart-rate strap: power/HR columns show "no data". */
export const NoSensors: Story = {
  args: { laps: demoLapsNoSensors, powerStream: null, heartrateStream: null },
};

/** Laps without stream indices and no streams loaded: no lap charts. */
export const WithoutStreams: Story = {
  args: {
    laps: demoLaps.map((lap) => ({ ...lap, startIndex: null, endIndex: null })),
    timeStream: null, powerStream: null, heartrateStream: null, altitudeStream: null, velocityStream: null,
  },
};

/** A ride recorded as a single lap. */
export const SingleLap: Story = { args: { laps: demoLaps.slice(1, 2) } };
