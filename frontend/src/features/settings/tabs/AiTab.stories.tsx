import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import AiTab from './AiTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → AI: the provider with its key, and the switch of the AI texts.
 *
 * Data: `useAiProvider` → `/v2/ai/provider` (key `['v2','ai-provider']`). Built from `features/settings/preferences/{AiProviderSettings,AiTextsSettings}`.
 */
const meta = {
  title: 'Features/settings/AiTab',
  component: AiTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof AiTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
