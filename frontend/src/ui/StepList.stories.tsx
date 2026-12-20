import { Box, Typography } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

import Panel from './Panel';
import StepList, { type StepListItem } from './StepList';

import type { Meta, StoryObj } from '@storybook/react-vite';

const PLAN: StepListItem[] = [
  { name: 'Rozgrzewka', duration: '10 min', target: '140–196 W', zone: 'Z2', state: 'done' },
  { name: 'Próg 1', duration: '10 min', target: '266–280 W', zone: 'Z4', state: 'current' },
  { name: 'Przerwa', duration: '5 min', target: '140–154 W', zone: 'Z1', state: 'upcoming' },
  { name: 'Próg 2', duration: '10 min', target: '266–280 W', zone: 'Z4', state: 'upcoming' },
  { name: 'Schłodzenie', duration: '10 min', target: '168–126 W', zone: 'Z1', state: 'upcoming' },
  { name: 'Swobodnie', duration: 'LAP', target: 'Dowolna', zone: null, state: 'upcoming' },
];

/**
 * The workout plan of the trainer cockpit (mockup `workout-player` "Plan treningu"), shown in its `Panel`: zone bar, name and
 * duration, target on the right; the current step framed in the accent (`aria-current="step"`), finished steps checked.
 *
 * - Do: keep the whole plan in the list; give it a `maxHeight` through `sx` and it scrolls (it is focusable for the keyboard).
 * - Don't: colour the bars yourself; pass the power `zone` (null for a step without a target).
 */
const meta = {
  title: 'UI/StepList',
  component: StepList,
  parameters: { mockup: { src: 'redesign/workout-player.webp', rect: [1155, 280, 406, 386] } satisfies MockupCrop },
  args: { items: PLAN, ariaLabel: 'Kroki treningu' },
  render: (args) => (
    <Box sx={{ width: 406 }}>
      <Panel title="Plan treningu" action={<Typography variant="body2" component="span">zostało 30:48</Typography>}>
        <StepList {...args} />
      </Panel>
    </Box>
  ),
} satisfies Meta<typeof StepList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** A long interval plan scrolls inside a fixed height. */
export const LongPlan: Story = {
  args: {
    items: Array.from({ length: 14 }, (_, index): StepListItem => ({
      name: index % 2 ? 'Odpoczynek' : `Interwał ${index / 2 + 1}`, duration: index % 2 ? '2 min' : '3 min',
      target: index % 2 ? '140 W' : '300 W', zone: index % 2 ? 'Z1' : 'Z5', state: index < 3 ? 'done' : index === 3 ? 'current' : 'upcoming',
    })),
    sx: { maxHeight: 320 },
  },
};
