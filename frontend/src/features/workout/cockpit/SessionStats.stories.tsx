import { sessionMetrics } from '@/storybook/fixtures/workout';

import SessionStats from './SessionStats';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Session totals in the cockpit side column: elapsed / total time, virtual distance, kJ and TSS.
 *
 * Data: pure props — `execution.workoutElapsedMs`, `totalWorkoutDurationMs(steps)` and
 * `useTrainerSession().snapshot.metrics.session` (no REST).
 * A plain `<dl>` column (icon, label, value + small unit) — no surface, no accent colours.
 *
 * Do: keep the units small next to the number. Don't: add charts here — the profile chart is below.
 */
const meta = {
  title: 'Features/workout/cockpit/SessionStats',
  component: SessionStats,
  args: { elapsedMs: 852_000, totalMs: 2_700_000, session: sessionMetrics },
} satisfies Meta<typeof SessionStats>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgress: Story = {};

export const JustStarted: Story = {
  args: { elapsedMs: 0, session: { ...sessionMetrics, durationSec: 0, kilojoules: 0, distanceKm: 0, normalizedPower: null, intensityFactor: null, tss: null } },
};
