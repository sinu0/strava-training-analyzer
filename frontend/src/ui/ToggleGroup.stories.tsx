import { fn } from 'storybook/test';

import type { MockupCrop } from '@/storybook/reference/crops';

import ToggleGroup from './ToggleGroup';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Single-choice switch: `pills` for chart series, `segmented` for views and the trainer control mode of the cockpit.
 * The pick is framed and tinted in the accent (the sheet's look; the `workout-player` mockup fills it instead).
 * An item that is not available now is `disabled`: faded and not clickable (ERG without a connected trainer).
 * A list as `value` makes the pills a multi-select (the bottom-bar shortcut picker in `components/settings/MobileNavigationSettings`);
 * pills wrap onto the next line when they do not fit.
 */
const meta = {
  title: 'UI/ToggleGroup',
  component: ToggleGroup,
  parameters: { mockup: { src: 'redesign/workout-player.webp', rect: [222, 650, 365, 45] } satisfies MockupCrop },
  args: {
    variant: 'segmented', ariaLabel: 'Tryb sterowania trenażerem', value: 'erg', onChange: fn(),
    items: [{ value: 'erg', label: 'ERG' }, { value: 'resistance', label: 'Opór' }, { value: 'free', label: 'Wolna' }],
  },
} satisfies Meta<typeof ToggleGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Segmented: Story = {};

/** Before the trainer is connected only the free ride is available. */
export const WithDisabled: Story = {
  args: {
    value: 'free',
    items: [{ value: 'erg', label: 'ERG', disabled: true }, { value: 'resistance', label: 'Opór', disabled: true }, { value: 'free', label: 'Wolna' }],
  },
};

export const Pills: Story = {
  parameters: { mockup: undefined },
  args: { variant: 'pills', ariaLabel: 'Serie', value: 'power', items: [{ value: 'power', label: 'Moc' }, { value: 'hr', label: 'Tętno' }, { value: 'elevation', label: 'Wysokość' }] },
};

/** Multi-select pills: every picked item is pressed on its own; the consumer toggles the clicked value. */
export const MultiSelect: Story = {
  args: {
    variant: 'pills', ariaLabel: 'Skróty dolnego paska', value: ['today', 'plan'],
    items: [{ value: 'today', label: 'Dziś' }, { value: 'plan', label: 'Plan' }, { value: 'history', label: 'Historia' }, { value: 'routes', label: 'Trasy' }, { value: 'weather', label: 'Pogoda' }],
  },
};
