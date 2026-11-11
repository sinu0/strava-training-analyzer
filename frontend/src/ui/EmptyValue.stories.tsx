import EmptyValue from './EmptyValue';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Calm "no value" state: a dash where the number would be. Missing data is the everyday case (a long break),
 * not an error.
 *
 * - Do: use it in value slots (`StatusRow`, stat tiles) when a metric has no data yet.
 * - Do: keep `label` meaningful ("Brak oceny") — screen readers announce it instead of the dash.
 * - Don't: use a warning `Alert` or a red pill for missing data.
 */
const meta = {
  title: 'UI/EmptyValue',
  component: EmptyValue,
  args: { label: 'Brak oceny', showLabel: false },
} satisfies Meta<typeof EmptyValue>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithVisibleLabel: Story = { args: { showLabel: true, label: 'Brak danych' } };
