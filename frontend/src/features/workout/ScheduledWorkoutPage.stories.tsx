import { Route, Routes } from 'react-router-dom';

import { deliveryCapabilities, scheduledWorkout, workoutExecution } from '@/storybook/fixtures/workout';

import ScheduledWorkoutPage from './ScheduledWorkoutPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const ROUTE = '/training/workouts/plan-1';
const WORKOUT_KEY = ['scheduled-workout', 'plan-1'];

/**
 * Scheduled workout `/training/workouts/:id`: immutable snapshot of the planned session (name,
 * description, duration, FTP at execution, TSS, power profile), start/resume on the trainer,
 * FIT/ZWO download and the Garmin delivery status.
 *
 * Data: `workoutApi` via `useQuery` — `GET /v2/workouts/scheduled/{id}` (key `['scheduled-workout', id]`),
 * `GET /v2/workouts/executions/active` (`['active-workout-execution']`),
 * `GET /v2/workouts/delivery-capabilities` (`['workout-delivery-capabilities']`); start → `POST …/executions/start`.
 * Adapter over `ScheduledWorkoutView` (`buildScheduledWorkoutModel`): `PageHeader` with the start/resume button (the one filled button),
 * `KeyNumbersBand`, a `Panel` with `PowerProfileThumb`, a delivery `Panel` with `StatusList` (files, Garmin); `@/pwa/PwaCapabilityBanner`.
 *
 * Do: block start while another execution is active. Don't: re-derive steps from the template — show the snapshot.
 */
const meta = {
  title: 'Screens/ScheduledWorkoutPage',
  component: ScheduledWorkoutPage,
  render: () => <Routes><Route path="/training/workouts/:id" element={<ScheduledWorkoutPage />} /></Routes>,
  parameters: {
    layout: 'fullscreen',
    route: ROUTE,
    queryData: [
      [WORKOUT_KEY, scheduledWorkout],
      [['active-workout-execution'], null],
      [['workout-delivery-capabilities'], deliveryCapabilities],
    ],
  },
} satisfies Meta<typeof ScheduledWorkoutPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** This workout is already running: the main button resumes it. */
export const Resume: Story = {
  parameters: {
    queryData: [
      [WORKOUT_KEY, scheduledWorkout],
      [['active-workout-execution'], workoutExecution],
      [['workout-delivery-capabilities'], deliveryCapabilities],
    ],
  },
};

/** Another workout is running on a phone: start is disabled, the notice names the device and offers to take over or end it. */
export const AnotherActive: Story = {
  parameters: {
    queryData: [
      [WORKOUT_KEY, scheduledWorkout],
      [['active-workout-execution'], { ...workoutExecution, scheduledWorkoutId: 'plan-other', workoutNameSnapshot: 'Tempo 3 × 12 min', deviceId: 'phone', deviceName: 'Android Pixel 9 · Chrome', deviceSeenAt: '2026-11-11T17:44:12Z' }],
      [['workout-delivery-capabilities'], deliveryCapabilities],
    ],
  },
};

/** Unseeded workout query: stays loading (no backend in Storybook). */
export const Loading: Story = { parameters: { queryData: [] } };
