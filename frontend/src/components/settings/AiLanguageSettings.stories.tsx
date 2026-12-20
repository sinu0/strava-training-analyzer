import { apiResponds } from '@/storybook/api';
import { AI_SETTINGS_QUERY_KEY, aiSettings } from '@/storybook/fixtures/settings';
import { Panel } from '@/ui';

import AiLanguageSettings from './AiLanguageSettings';


import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Language of AI-generated text (notes, predictions, answers), stored on the backend via
 * `useAiSettings()` / `useUpdateAiSettings()` — independent of the UI language.
 *
 * Used in Settings → AI (`features/settings/tabs/AiTab.tsx`), inside a `Surface`.
 *
 * No props. The group is disabled while loading or after a load error; a load error also shows an alert.
 * Do: keep options in step with `availableLanguages` from the backend. Don't: write the UI
 * language from here.
 */
const meta = {
  title: 'Components/settings/AiLanguageSettings',
  component: AiLanguageSettings,
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
  parameters: { queryData: [[AI_SETTINGS_QUERY_KEY, aiSettings]] },
} satisfies Meta<typeof AiLanguageSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const English: Story = { parameters: { queryData: [[AI_SETTINGS_QUERY_KEY, { ...aiSettings, language: 'en' }]] } };

/** Unknown saved value → nothing selected. */
export const MissingValue: Story = { parameters: { queryData: [[AI_SETTINGS_QUERY_KEY, { ...aiSettings, language: undefined }]] } };

/** No seeded data: loading (disabled), then the request fails without a backend → load error alert. */
export const LoadError: Story = { parameters: { queryData: [] }, beforeEach: apiResponds('error') };
