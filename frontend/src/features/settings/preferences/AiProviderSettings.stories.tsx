import { AI_PROVIDER_KEY } from '@/features/settings/useAiProvider';
import { apiResponds } from '@/storybook/api';
import { aiProvider } from '@/storybook/fixtures/settings';
import { Panel } from '@/ui';

import AiProviderSettings from './AiProviderSettings';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Address, model and key of the AI provider (any OpenAI-compatible API), stored on the backend via `useAiProvider()`.
 * The key is write-only: the backend returns only whether one is saved.
 *
 * Used in Settings → AI (`features/settings/tabs/AiTab.tsx`), inside a `Panel`. No props.
 *
 * Do: keep every provider equal — a new one is one more preset. Don't: show or prefill a saved key.
 */
const meta = {
  title: 'Components/settings/AiProviderSettings',
  component: AiProviderSettings,
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
  parameters: { queryData: [[AI_PROVIDER_KEY, aiProvider]] },
} satisfies Meta<typeof AiProviderSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Saved: Story = {};

/** Nothing saved yet: only the provider choice. */
export const Empty: Story = { parameters: { queryData: [[AI_PROVIDER_KEY, { apiKeySaved: false }]] } };

/** An address outside the presets shows the address field. */
export const OtherProvider: Story = {
  parameters: { queryData: [[AI_PROVIDER_KEY, { baseUrl: 'http://ollama:11434/v1', model: 'qwen2.5:7b', apiKeySaved: false }]] },
};

export const LoadError: Story = { parameters: { queryData: [] }, beforeEach: apiResponds('error') };
