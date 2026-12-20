import { Panel } from '@/ui';

import ThemeModeSettings from './ThemeModeSettings';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Dark / light colour-mode picker. Reads and writes `useColorMode()`, so it follows (and changes)
 * the story's theme like the toolbar does.
 *
 * Used in Settings → General (`features/settings/tabs/GeneralTab.tsx`), inside a `Surface`.
 *
 * No props. Do: keep the card look in line with `ChoiceCardGroup`. Don't: add a mode without
 * tokens for it in `theme.ts`.
 */
const meta = {
  title: 'Components/settings/ThemeModeSettings',
  component: ThemeModeSettings,
  decorators: [(Story) => <Panel sx={{ pt: 2.5 }}><Story /></Panel>],
} satisfies Meta<typeof ThemeModeSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
