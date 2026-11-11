import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import EquipmentTab from './EquipmentTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Equipment: bikes and parts with mileage, replacement interval usage and an add form.
 *
 * Data: `useEquipment` → `GET /equipment` (key `['equipment']`), create / delete mutations in `hooks/useEquipment`.
 * Built from `@/ui` `Surface`; `components/admin/EquipmentSection`.
 *
 * Do: warn above 100 % usage. Don't: delete without confirmation.
 */
const meta = {
  title: 'Features/settings/EquipmentTab',
  component: EquipmentTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof EquipmentTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // a11y todo (component defect): button-name, aria-progressbar-name — EquipmentSection delete icon buttons and usage bars are unlabelled.
  parameters: { a11y: { test: 'todo' } },
};

/** No equipment yet. */
export const Empty: Story = { parameters: { queryData: [[['equipment'], []]] } };
