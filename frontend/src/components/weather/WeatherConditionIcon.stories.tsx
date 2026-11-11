import { Stack } from '@mui/material';

import WeatherConditionIcon from './WeatherConditionIcon';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Small illustrated weather icon (sunny, cloud, rain, snow, storm) resolved from a WMO
 * `weatherCode` or an explicit `kind`. Used in `WeatherWidgetHeader`, `WeatherForecastViews` and
 * `components/admin/WeatherJobSection.tsx`.
 *
 * Props: `code` or `kind` (kind wins), `size` px (default 20), `alt` — pass `alt=""` when the icon is
 * decorative next to a text label.
 *
 * Do: add new kinds in `constants/weatherIcons.ts`. Don't: use it for large illustrations — those
 * come from `getWeatherIllustrationPath`.
 */
const meta = {
  title: 'Components/weather/WeatherConditionIcon',
  component: WeatherConditionIcon,
  args: { code: 2, size: 40 },
  argTypes: { kind: { control: 'select', options: [undefined, 'sunny', 'cloud', 'rain', 'snow', 'storm'] } },
} satisfies Meta<typeof WeatherConditionIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Kinds: Story = {
  render: (args) => (
    <Stack direction="row" spacing={2}>
      {(['sunny', 'cloud', 'rain', 'snow', 'storm'] as const).map((kind) => (
        <WeatherConditionIcon key={kind} {...args} kind={kind} />
      ))}
    </Stack>
  ),
};

/** No code available: falls back to "partly cloudy". */
export const MissingCode: Story = { args: { code: undefined } };
