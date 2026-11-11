import { Box } from '@mui/material';
import { useState } from 'react';
import { fn } from 'storybook/test';

import { weatherGradient } from '@/storybook/fixtures/weather';

import WeatherForecastViews from './WeatherForecastViews';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Riding forecast body of the weather widget: outdoor-score bar, then either "today" (24 h score
 * gradient with the best ride window, tap an hour for details) or "week" (one row per day with
 * score, temperatures and best window). Used in `pages/WeatherPage.tsx`.
 *
 * Props: `gradient` (current + days, today matched by local date), `view` ('today' | 'week'),
 * `onViewChange`.
 *
 * Do: keep the day matching on `localDate()` — fixtures generate dates relative to today. Don't:
 * compute scores here; they come from the backend (or the studio profile adapter).
 */
const meta = {
  title: 'Components/weather/WeatherForecastViews',
  component: WeatherForecastViews,
  args: { gradient: weatherGradient, view: 'today', onViewChange: fn() },
  argTypes: { view: { control: 'inline-radio', options: ['today', 'week'] } },
  decorators: [(Story) => <Box sx={{ maxWidth: 640 }}><Story /></Box>],
  // Component defect: the outdoor-score LinearProgress has no accessible name (axe `aria-progressbar-name`).
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof WeatherForecastViews>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Week: Story = { args: { view: 'week' } };

/** Interactive: the view toggle switches between today and week. */
export const Toggle: Story = {
  render: function Render(args) {
    const [view, setView] = useState<'today' | 'week'>('today');
    return <WeatherForecastViews {...args} view={view} onViewChange={setView} />;
  },
};

/** No forecast days (stale cache): only the current score is shown. */
export const NoDays: Story = { args: { gradient: { ...weatherGradient, days: [] } } };
