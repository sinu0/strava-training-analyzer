import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import EquipmentTab from './EquipmentTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Equipment: bikes and parts with mileage, replacement interval usage and an add form.
 *
 * Data: `useEquipment` → `GET /equipment` (key `['equipment']`), create / delete mutations in `hooks/useEquipment`.
 * Built from `@/ui` `Panel`; `features/settings/admin/EquipmentSection`.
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
};

/** No equipment yet. */
export const Empty: Story = { parameters: { queryData: [[['equipment'], []]] } };
