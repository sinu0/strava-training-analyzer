import CuePill from './CuePill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Coaching cue under the live numbers ("increase power to 266 W", "cadence 88–95 rpm"). The cockpit
 * computes it in `cues.ts` and shows it only after it held for 5 s (`useSustainedCue`).
 *
 * Data: pure props, no hooks/endpoints. Built from `@/ui` `StatusPill` (tone from the cue).
 *
 * Do: keep one short imperative sentence. Don't: show a cue while ERG holds the target itself.
 */
const meta = {
  title: 'Features/workout/cockpit/CuePill',
  component: CuePill,
  args: { cue: { key: 'power-up', tone: 'warning', text: 'Zwiększ moc do 266 W' } },
} satisfies Meta<typeof CuePill>;

export default meta;
type Story = StoryObj<typeof meta>;

export const IncreasePower: Story = {};

export const DecreasePower: Story = { args: { cue: { key: 'power-down', tone: 'error', text: 'Zmniejsz moc do 280 W' } } };

/** On target: renders nothing. */
export const NoCue: Story = { args: { cue: null } };
