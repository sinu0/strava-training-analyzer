import { fn } from 'storybook/test';

import { demoStreams } from '@/storybook/fixtures/activity';

import InteractiveStreamsChart from './InteractiveStreamsChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Activity streams (power, heart rate, cadence, altitude, speed) on a shared time axis with hover
 * and brush selection that reports stats for the selected range. Currently not rendered by any
 * screen — only its `BrushRange` type is used (by `LapsTab`); the detail page uses `StreamChart` from `@/ui`.
 *
 * Props: the streams (each may be `null`), `onHoverIndex` (sync with the map), `onSelectionChange`.
 *
 * Do: reuse it when the detail page gets range selection. Don't: fork a second interactive chart.
 */
const meta = {
  title: 'Components/activity/InteractiveStreamsChart',
  component: InteractiveStreamsChart,
  args: { ...demoStreams, onHoverIndex: fn(), onSelectionChange: fn() },
  decorators: [(Story) => <div style={{ width: 720 }}><Story /></div>],
} satisfies Meta<typeof InteractiveStreamsChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Ride without power meter or cadence sensor. */
export const HeartRateOnly: Story = { args: { powerStream: null, cadenceStream: null } };

/** No streams at all. */
export const Empty: Story = {
  args: {
    timeStream: null, powerStream: null, heartrateStream: null, cadenceStream: null,
    altitudeStream: null, velocityStream: null, distanceStream: null,
  },
};
