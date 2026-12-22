import { aiRideText, aiTodayText } from '@/storybook/fixtures/aiTexts';

import AiTextCard from './AiTextCard';
import { AI_TEXTS_KEY } from './useAiText';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Text written by the AI provider about today (Today) or a ride (ride page, overview), via `useAiText()`.
 * Hidden when the texts are switched off in Settings → AI.
 *
 * Do: say who wrote it. Don't: write texts for old rides without a click, every text costs money.
 */
const meta = {
  title: 'Features/ai-texts/AiTextCard',
  component: AiTextCard,
  args: { subject: 'today', auto: false },
  parameters: { queryData: [[[...AI_TEXTS_KEY, 'today'], aiTodayText], [[...AI_TEXTS_KEY, 'rides/1'], aiRideText], [[...AI_TEXTS_KEY, 'rides/2'], { available: true }]] },
} satisfies Meta<typeof AiTextCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Today: Story = {};

export const Ride: Story = { args: { subject: 'rides/1' } };

/** An older ride without a text yet. */
export const NotWritten: Story = { args: { subject: 'rides/2' } };
