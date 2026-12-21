import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import AiTab from './AiTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → AI: provider with its key, language and coaching style of generated text, provider / model / knowledge status and the batch runner with its validation report.
 *
 * Data: `useAiProvider` → `/v2/ai/provider` (key `['v2','ai-provider']`), `useAiSettings` → `GET /v2/ai/settings` (key `['v2','ai-settings']`), `useAiStatus` → `GET /ai/status` (key `['aiStatus']`), `useAiValidationReport` → `GET /ai/validation-report` (key `['aiValidationReport']`), `useRunAiBatch`.
 * Built from `@/ui` `Panel`; `features/settings/preferences/{AiProviderSettings,AiLanguageSettings,AiCoachingStyleSettings}`, `features/settings/admin/AiStatusSection`.
 *
 * Do: show provider state honestly (disabled / unavailable). Don't: run the batch without a model.
 */
const meta = {
  title: 'Features/settings/AiTab',
  component: AiTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof AiTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
