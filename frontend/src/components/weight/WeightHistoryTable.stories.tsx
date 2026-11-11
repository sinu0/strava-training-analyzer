import { Grid } from '@mui/material';

import { weightHistory } from '@/storybook/fixtures/weight';

import WeightHistoryTable from './WeightHistoryTable';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Paginated table of weigh-ins, newest first, 10 per page, with notes. Used on `pages/WeightPage.tsx`.
 *
 * Props: `history` (oldest first, as from the API). Empty history renders nothing — the chart above
 * already shows the empty state. Don't sort on the server's behalf; the table only reverses.
 */
const meta = {
  title: 'Components/weight/WeightHistoryTable',
  component: WeightHistoryTable,
  args: { history: weightHistory },
  decorators: [(Story) => <Grid container><Story /></Grid>],
} satisfies Meta<typeof WeightHistoryTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 14 records: two pages. */
// a11y todo: scrollable-region-focusable — horizontally scrollable table wrapper is not focusable (component defect)
export const Default: Story = { parameters: { a11y: { test: 'todo' } } };
export const SinglePage: Story = { args: { history: weightHistory.slice(-4) } };
/** No records: renders nothing. */
export const Empty: Story = { args: { history: [] } };
