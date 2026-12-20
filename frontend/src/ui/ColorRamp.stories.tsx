import { getThemeTokens } from '@/theme/theme';

import ColorRamp from './ColorRamp';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Legend of a colour scale: one rounded step per colour, captions under the ends (route heatmap "how often").
 *
 * - Do: pass the same colours the map or chart paints with, low → high.
 * - Don't: use it for categories without an order — that is a row of `LegendDot`s.
 */
const meta = {
  title: 'UI/ColorRamp',
  component: ColorRamp,
  args: { colors: getThemeTokens('dark').map.densityStops.map(stop => stop.color), scale: ['Less often', 'More often'] },
} satisfies Meta<typeof ColorRamp>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
