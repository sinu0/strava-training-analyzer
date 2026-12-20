import { personalRecords } from '@/storybook/fixtures/profile';

import PersonalRecordWall from './PersonalRecordWall';

import type { Meta, StoryObj } from '@storybook/react-vite';

const KEY = ['personal-records'];

/**
 * Personal records grouped by kind (power, distance, elevation, speed, TSS); each tile lists up to three
 * records with an improvement pill and opens the record's activity on click. Renders nothing while
 * loading or when there are no records. Used by `features/profile/ProfilePage.tsx` in the "Records" widget.
 *
 * Data: `usePersonalRecords` → `['personal-records']`. Grouping is by the `recordType` prefix
 * (`BEST_`, `LONGEST_`, `MOST_`, `FASTEST_`, anything else → TSS).
 * Do: add a new prefix to `GROUPED` with a message key. Don't: show improvement when it is missing or ≤ 0.
 */
const meta = {
  title: 'Components/profile/PersonalRecordWall',
  component: PersonalRecordWall,
  parameters: { queryData: [[KEY, personalRecords]] },
} satisfies Meta<typeof PersonalRecordWall>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Records without previous values: no improvement pills. */
export const NoImprovements: Story = {
  parameters: {
    queryData: [[KEY, personalRecords.map(({ improvementPercent: _improvement, previousValue: _previous, ...rest }) => rest)]],
  },
};

/** No records yet: the wall renders nothing (the widget frame stays on the page). */
export const Empty: Story = { parameters: { queryData: [[KEY, []]] } };
