import { readinessCheckedIn, readinessQueryKey, readinessWithoutCheckIn } from '@/storybook/fixtures/checkin';

import MorningCheckInCard from './MorningCheckInCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Hooper-style morning check-in on Today: four 1–5 questions (sleep, legs, motivation, soreness);
 * after saving it collapses to a summary pill with an edit action. Never blocks the screen.
 *
 * Data: `useReadiness` → `GET /analytics/readiness` (key `['readiness']`, reads `checkIn`),
 * `useSaveReadinessCheckIn` → `POST /analytics/readiness/check-in`.
 * Built from `@/ui` `Widget`, `StatusPill`, `CheckInScale` (one radio group per question).
 *
 * Do: keep every answer a labelled radio. Don't: make it modal or required.
 */
const meta = {
  title: 'Features/checkin/MorningCheckInCard',
  component: MorningCheckInCard,
  parameters: { queryData: [[readinessQueryKey, readinessWithoutCheckIn]] },
} satisfies Meta<typeof MorningCheckInCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotDoneYet: Story = {
};

export const DoneToday: Story = { parameters: { queryData: [[readinessQueryKey, readinessCheckedIn]] } };
