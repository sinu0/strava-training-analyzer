import { Button } from '@mui/material';

import { ActionRow, SettingsStack } from './SettingsSection';
import SettingsSection from './SettingsSection';
import { StatusList, StatusRow } from './StatusList';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * One group of a settings-style screen: display-italic heading, calm description and an optional quiet action; the content
 * (usually a `StatusList`) sits below with no surface. `SettingsStack` spaces several sections, `ActionRow` is a `StatusRow`
 * with a quiet outlined button on the right.
 *
 * - Do: `level="h2"` on pages without a tab heading, `h3` inside a tab; one primary action per screen.
 * - Don't: wrap it in a `Panel` — groups are separated by space and list dividers.
 */
const meta = {
  title: 'UI/SettingsSection',
  component: SettingsSection,
  args: { title: 'Synchronizacja', description: 'Import aktywności i automatyczny sync.', action: <Button size="small">Odśwież</Button> },
  render: (args) => (
    <SettingsStack>
      <SettingsSection {...args}>
        <StatusList>
          <StatusRow label="Ostatni import" description="Wczoraj, 21:40" />
          <ActionRow label="Pełny import" description="Pobiera całą historię" actionLabel="Uruchom" onClick={() => {}} />
          <ActionRow label="Usuń cache" actionLabel="Usuń" destructive onClick={() => {}} />
          <ActionRow label="Heatmapa" actionLabel="Przebuduj" nameWithLabel={false} pending onClick={() => {}} />
        </StatusList>
      </SettingsSection>
      <SettingsSection title="Druga grupa" level="h3" />
    </SettingsStack>
  ),
} satisfies Meta<typeof SettingsSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
