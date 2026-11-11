import { Stack } from '@mui/material';
import { useState } from 'react';

import CheckInScale from './CheckInScale';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Quick subjective rating (sleep, legs, motivation, soreness), 1–`max`. A radio group: each option is
 * announced as "<label> <n>".
 *
 * - Do: stack several scales for a morning check-in; keep labels to one word.
 * - Do: start with `value={null}` — nothing preselected.
 * - Don't: use it for numeric inputs with more than ~7 options.
 */
const meta = {
  title: 'UI/CheckInScale',
  component: CheckInScale,
  args: { label: 'Sen', value: 4, max: 5, onChange: () => {} },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <CheckInScale {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof CheckInScale>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const NothingPicked: Story = { args: { value: null } };

export const MorningCheckIn: Story = {
  render: function Render() {
    const [values, setValues] = useState<Record<string, number | null>>({ Sen: 4, Nogi: 4, Motywacja: null, Bolesność: 2 });
    return (
      <Stack spacing={1.5}>
        {Object.entries(values).map(([label, value]) => (
          <CheckInScale key={label} label={label} value={value} onChange={next => setValues(current => ({ ...current, [label]: next }))} />
        ))}
      </Stack>
    );
  },
};

export const Mobile: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
