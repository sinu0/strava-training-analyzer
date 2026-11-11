import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import AthleteTab from './AthleteTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Athlete: FTP, LTHR, max / resting HR, weight link and date of birth, validated against `PROFILE_LIMITS`; saves only changed fields.
 *
 * Data: `useProfile` → `GET /profile` (key `['profile']`), `useUpdateProfile` → `PUT /profile`.
 * Built from `@/ui` `Widget`, `SkeletonCard`; `PolishDateField`; MUI `TextField`, `Alert`.
 *
 * Do: validate on the client before saving. Don't: send unchanged fields (partial update).
 */
const meta = {
  title: 'Features/settings/AthleteTab',
  component: AthleteTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof AthleteTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Profile unseeded: skeleton. */
export const Loading: Story = {
  // a11y todo (component defect): aria-progressbar-name — the @/ui LoadingState / MUI LinearProgress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: [] },
  beforeEach: pendingApi,
};
