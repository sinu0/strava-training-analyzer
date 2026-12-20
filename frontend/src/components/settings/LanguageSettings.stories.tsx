import { Panel } from '@/ui';

import LanguageSettings from './LanguageSettings';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Interface language picker (Polski / English) built on `ChoiceCardGroup`. Reads and writes the
 * language from `useI18n()`, so choosing here switches the whole story (like the toolbar).
 *
 * Used in Settings → General (`features/settings/tabs/GeneralTab.tsx`), inside a `Surface`.
 *
 * No props. Do: add a language here only together with a locale file. Don't: confuse it with
 * `AiLanguageSettings` — AI text language is stored on the backend separately.
 */
const meta = {
  title: 'Components/settings/LanguageSettings',
  component: LanguageSettings,
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
} satisfies Meta<typeof LanguageSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
