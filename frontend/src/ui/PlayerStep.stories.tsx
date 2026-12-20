import { Box } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

import PlayerStep from './PlayerStep';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The current step of the trainer cockpit (mockup `workout-player`): chips, italic step name with its target, a big
 * countdown, the accent progress bar with its scale and the next step. The step name is the page's `h1` and is announced
 * when it changes. Numbers scale with the shorter screen side, so check it at the `mockup` viewport.
 *
 * - Do: pass the target without its unit (`target="266–280"`, `unit="W"`), so the figure stays emphasised on its own.
 * - Do: use `note` for the coach's instruction of the step; it sits on the chip row and does not grow the card.
 * - Don't: put controls inside; the cockpit keeps them in its dock.
 */
const meta = {
  title: 'UI/PlayerStep',
  component: PlayerStep,
  parameters: { layout: 'fullscreen', mockup: { src: 'redesign/workout-player.webp', rect: [28, 283, 1095, 348] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
  args: {
    chips: <><StatusPill variant="outline" label="KROK 3 z 6" /><StatusPill variant="outline" tone="primary" label="Z4 · 95–100%" /></>,
    title: 'Próg 1', duration: '10 min', target: '266–280', unit: 'W', countdown: '05:48', countdownLabel: 'do końca kroku',
    progress: 0.42, progressLabel: 'Postęp kroku', scale: ['04:12', '10:00'], next: 'Następny: Przerwa · 5 min @ 140–154 W',
  },
  decorators: [(Story) => <Box sx={{ width: 1095 }}><Story /></Box>],
} satisfies Meta<typeof PlayerStep>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** With the step averages opposite the next step and the coach's note on the chip row. */
export const WithNoteAndAverages: Story = {
  args: { aside: 'krok śr. 268 · maks 289 · NP 231', note: 'Równo, bez szarpania. Oddech pod kontrolą.' },
};

/** A lap step counts up and has no end on its scale. */
export const LapStep: Story = {
  args: {
    chips: <><StatusPill variant="outline" label="KROK 6 z 6" /><StatusPill variant="outline" tone="primary" label="Dowolna" /></>,
    title: 'Swobodnie', duration: 'LAP', target: '—', unit: undefined, countdown: '01:05', countdownLabel: 'czas kroku',
    progress: 0, scale: ['01:05', 'LAP'], next: 'Następny: Koniec treningu',
  },
};

/** `flash`: the last 3 s of a step — a blinking warning ring with the 3-2-1 beeps (steady when motion is reduced). */
export const Flash: Story = { args: { flash: true, countdown: '0:02' } };
