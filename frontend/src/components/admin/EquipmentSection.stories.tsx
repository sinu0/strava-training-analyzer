import { equipment } from '@/storybook/fixtures/admin';

import EquipmentSection from './EquipmentSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Bikes and wear parts with distance, replacement limit and a usage bar (warning above 80 %), plus
 * an "add" dialog and delete. Data from `useEquipment()` (query key `['equipment']`); renders
 * nothing while loading.
 *
 * Used in Settings → Equipment (`features/settings/tabs/EquipmentTab.tsx`).
 *
 * No props. Do: add a part type to `TYPE_LABELS` in both languages. Don't: compute usage here —
 * `usagePercent` comes from the backend.
 */
const meta = {
  title: 'Components/admin/EquipmentSection',
  component: EquipmentSection,
  // a11y todo: usage LinearProgress has no accessible name (aria-progressbar-name) and the icon-only
  // delete buttons have no label (button-name) — component defects.
  parameters: { queryData: [[['equipment'], equipment]], a11y: { test: 'todo' } },
} satisfies Meta<typeof EquipmentSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No equipment yet: empty text, no cards — passes a11y. */
export const Empty: Story = { parameters: { queryData: [[['equipment'], []]], a11y: { test: 'error' } } };
