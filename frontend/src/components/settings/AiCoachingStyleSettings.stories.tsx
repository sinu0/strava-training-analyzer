import { apiResponds } from '@/storybook/api';
import { AI_SETTINGS_QUERY_KEY, aiSettings } from '@/storybook/fixtures/settings';
import { Surface } from '@/ui';

import AiCoachingStyleSettings from './AiCoachingStyleSettings';


import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Default coaching persona for AI notes and answers (balanced / conservative / aggressive), stored
 * on the backend via `useAiSettings()` / `useUpdateAiSettings()`. Three-column `ChoiceCardGroup`.
 *
 * Used in Settings → AI (`features/settings/tabs/AiTab.tsx`), inside a `Surface`.
 *
 * No props. Disabled while loading, after a load error and while saving; a save error shows an alert.
 * Do: add a persona on the backend first (`availableCoachingStyles`), then here with messages.
 * Don't: show a persona the backend does not know.
 */
const meta = {
  title: 'Components/settings/AiCoachingStyleSettings',
  component: AiCoachingStyleSettings,
  decorators: [(Story) => <Surface><Story /></Surface>],
  parameters: { queryData: [[AI_SETTINGS_QUERY_KEY, aiSettings]] },
} satisfies Meta<typeof AiCoachingStyleSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AggressiveCoach: Story = {
  parameters: { queryData: [[AI_SETTINGS_QUERY_KEY, { ...aiSettings, coachingStyle: 'AGGRESSIVE_COACH' }]] },
};

/** Unknown saved value → nothing selected. */
export const MissingValue: Story = {
  parameters: { queryData: [[AI_SETTINGS_QUERY_KEY, { ...aiSettings, coachingStyle: undefined }]] },
};

/** No seeded data: loading, then the request fails without a backend → the group stays disabled. */
// a11y todo: AppUiContext's global fetching LinearProgress has no accessible name (aria-progressbar-name) — app-shell defect.
export const Unavailable: Story = { parameters: { queryData: [], a11y: { test: 'todo' } }, beforeEach: apiResponds('error') };
