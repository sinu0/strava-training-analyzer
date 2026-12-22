import { fn } from 'storybook/test';

import NumberField from './NumberField';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Number with a range. The typed text stays as it is (a cleared field stays empty); `onChange` gets the number,
 * or `null` while it is empty or out of range, so the form can hold back its button.
 *
 * Do: disable saving on `null`. Don't: write `Number(event.target.value) || default` in a plain `TextField`;
 * clearing it to type 90 then gives 4090.
 */
const meta = {
  title: 'Components/common/NumberField',
  component: NumberField,
  args: { label: 'Dystans (km)', size: 'small', value: 40, min: 20, max: 220, onChange: fn() },
} satisfies Meta<typeof NumberField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Out of range: the field says what it accepts. */
export const OutOfRange: Story = { args: { value: 5000 } };
