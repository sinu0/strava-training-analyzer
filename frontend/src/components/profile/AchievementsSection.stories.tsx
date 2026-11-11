import { pendingQuery } from '@/storybook/fixtures/layout';
import { achievements } from '@/storybook/fixtures/profile';

import AchievementsSection from './AchievementsSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Badge grid of gamification achievements: unlocked badges in colour with their unlock date, locked ones
 * greyed out; a tooltip carries the description. The "evaluate" button re-checks achievements on the
 * server. Used by `pages/ProfilePage.tsx` inside the "Achievements" widget.
 *
 * Data: `useAchievements` → `['achievements']`. Badge images come from `/illustrations/badge-*.png`
 * (mapped by id, then by type; emoji fallback when the image fails).
 * Do: map new achievement ids in `BADGE_IMAGE_MAP`. Don't: add badge colours outside theme tokens.
 */
const meta = {
  title: 'Components/profile/AchievementsSection',
  component: AchievementsSection,
  parameters: { queryData: [[['achievements'], achievements]] },
} satisfies Meta<typeof AchievementsSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllLocked: Story = {
  parameters: { queryData: [[['achievements'], achievements.map((a) => ({ ...a, unlocked: false, unlockedAt: undefined }))]] },
};

/** No achievements defined: only the evaluate button. */
export const Empty: Story = { parameters: { queryData: [[['achievements'], []]] } };

export const Loading: Story = {
  decorators: [pendingQuery(['achievements'])],
  // a11y todo: the spinner (and the global fetch LinearProgress in AppUiContext) have no accessible name (aria-progressbar-name).
  parameters: { queryData: [], a11y: { test: 'todo' } },
};
