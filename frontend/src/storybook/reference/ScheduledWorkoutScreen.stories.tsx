import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { workoutMessages } from '@/features/workout/messages';
import { buildScheduledWorkoutModel } from '@/features/workout/scheduledWorkoutModel';
import ScheduledWorkoutView from '@/features/workout/ScheduledWorkoutView';
import { deliveryCapabilities, scheduledWorkout, workoutExecution } from '@/storybook/fixtures/workout';
import type { WorkoutExecution } from '@/types/training';
import { Page } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** The scheduled workout in the real shell at the mockup viewport; no mockup of its own, it follows the ride detail. */
const meta = {
  title: 'Reference/Screens/Scheduled workout',
  parameters: { layout: 'fullscreen', route: '/training/workouts/plan-1' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen({ active = null }: { active?: WorkoutExecution | null }) {
  const model = buildScheduledWorkoutModel({ plan: scheduledWorkout, active, capabilities: deliveryCapabilities, t: workoutMessages.t });
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/training/workouts/:id" element={(
          <Page maxWidth={1200}>
            <ScheduledWorkoutView model={model} onStart={() => undefined} starting={false} startFailed={false} fitUrl="#fit" zwoUrl="#zwo" />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Planned: Story = { render: () => <Screen /> };

/** Another workout is running: start is disabled with a notice. */
export const AnotherActive: Story = { render: () => <Screen active={{ ...workoutExecution, scheduledWorkoutId: 'plan-other' }} /> };

export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
