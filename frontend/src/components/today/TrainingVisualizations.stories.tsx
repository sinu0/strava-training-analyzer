import { Box, Stack, Typography } from '@mui/material';

import { LoadDotMatrix, RecoveryFormGauge } from './TrainingVisualizations';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Two small readouts for the Today screen. `LoadDotMatrix` compares the current CTL, ATL and form as dot
 * rows (it is a snapshot, not a time series); `RecoveryFormGauge` places form on its −30…+30 range
 * (warning below −10, success from +5). Used by `features/today/TodayWidget.tsx`
 * (`<RecoveryFormGauge form={form} />`, `<LoadDotMatrix ctl=… atl=… form=… />`).
 *
 * Props: `ctl`, `atl`, `form` (numbers). Missing data is handled by the caller: TodayWidget does not
 * render the gauge when form is `null` — do not pass 0 for "unknown".
 * Do: keep thresholds in sync with the readiness copy. Don't: add colours locally — they come from tokens.
 */
const meta = {
  title: 'Components/today/TrainingVisualizations',
  component: LoadDotMatrix,
  args: { ctl: 71.2, atl: 64.8, form: 6.4 },
  decorators: [(Story) => <Box sx={{ maxWidth: 420 }}><Story /></Box>],
} satisfies Meta<typeof LoadDotMatrix>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Fatigued: Story = { args: { ctl: 68.5, atl: 92.3, form: -23.8 } };

/** New account: almost no load yet. */
export const LowLoad: Story = { args: { ctl: 4.1, atl: 6.0, form: -1.9 } };

export const FormGauge: Story = {
  render: () => (
    <Stack spacing={3}>
      {[-24, -8, 0, 6.4, 18].map((form) => (
        <Box key={form}>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>form = {form}</Typography>
          <RecoveryFormGauge form={form} />
        </Box>
      ))}
    </Stack>
  ),
};
