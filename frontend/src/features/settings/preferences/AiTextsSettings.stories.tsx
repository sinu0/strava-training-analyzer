import { AI_PROVIDER_KEY } from '@/features/settings/useAiProvider';
import { aiProvider } from '@/storybook/fixtures/settings';
import { Panel } from '@/ui';

import AiTextsSettings from './AiTextsSettings';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Switch of the AI texts on Today and the ride page, stored on the backend via `useEnableAiTexts()`.
 *
 * Used in Settings → AI (`features/settings/tabs/AiTab.tsx`), below the provider. No props.
 *
 * Do: say exactly what is sent. Don't: turn it on together with saving a provider.
 */
const meta = {
  title: 'Components/settings/AiTextsSettings',
  component: AiTextsSettings,
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
  parameters: { queryData: [[AI_PROVIDER_KEY, { ...aiProvider, textsEnabled: true }]] },
} satisfies Meta<typeof AiTextsSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const On: Story = {};

export const Off: Story = { parameters: { queryData: [[AI_PROVIDER_KEY, aiProvider]] } };

export const NoProvider: Story = { parameters: { queryData: [[AI_PROVIDER_KEY, { apiKeySaved: false }]] } };
