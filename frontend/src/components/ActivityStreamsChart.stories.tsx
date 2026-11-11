import { demoStreams } from '@/storybook/fixtures/activity';

import ActivityStreamsChart from './ActivityStreamsChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Activity streams over time: power, heart rate, cadence and altitude, downsampled to ~500 points.
 * Renders nothing when there are no streams. Used by `features/history/ActivityDetailV2Page.tsx`.
 *
 * Props: `timeStream`, `powerStream`, `heartrateStream`, `cadenceStream`, `altitudeStream` (each may be `null`).
 *
 * Do: take colours from chart tokens. Don't: replace a missing stream with zeros — pass `null`.
 */
const meta = {
  title: 'Components/ActivityStreamsChart',
  component: ActivityStreamsChart,
  args: {
    timeStream: demoStreams.timeStream,
    powerStream: demoStreams.powerStream,
    heartrateStream: demoStreams.heartrateStream,
    cadenceStream: demoStreams.cadenceStream,
    altitudeStream: demoStreams.altitudeStream,
  },
  decorators: [(Story) => <div style={{ width: 720 }}><Story /></div>],
} satisfies Meta<typeof ActivityStreamsChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No power meter: heart rate, cadence and altitude only. */
export const NoPower: Story = { args: { powerStream: null } };

/** No streams (manual entry): renders nothing. */
export const Empty: Story = {
  args: { timeStream: null, powerStream: null, heartrateStream: null, cadenceStream: null, altitudeStream: null },
};
