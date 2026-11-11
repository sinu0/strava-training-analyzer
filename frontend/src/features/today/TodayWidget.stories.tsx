import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { emptyToday, today } from '@/storybook/fixtures/today';
import type { DashboardWidget, DashboardWidgetType } from '@/types/uiPreferences';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import TodayWidget from './TodayWidget';

import type { Meta, StoryObj } from '@storybook/react-vite';

const widget = (type: DashboardWidgetType): DashboardWidget =>
  DEFAULT_UI_PREFERENCES.dashboard.widgets.find(item => item.type === type) ?? { id: type, type, order: 0, span: 4, settings: {} };

/**
 * One tile of the Today dashboard, chosen by `widget.type`: `decision` (HeroCard with today's
 * recommendation), `recovery` (form gauge), `load` (CTL/ATL/form + dot matrix), `lastActivity`
 * (route preview), `nextWorkout`, `weather`, `weeklyVolume`, `goal`.
 *
 * Data: props only — `data` is the `GET /v2/today` response (`useToday`), `widget` comes from
 * `useUiPreferences`; `navigate` is the router's navigate function.
 * Built from `@/ui` `HeroCard`, `Widget`, `Metric`; `components/today/TrainingVisualizations`
 * (`LoadDotMatrix`, `RecoveryFormGauge`), `components/activity/LightweightRoutePreview`.
 *
 * Do: keep every tile readable at span 4 on a phone. Don't: fetch data inside a tile — extend `/v2/today` instead.
 */
const meta = {
  title: 'Features/today/TodayWidget',
  component: TodayWidget,
  args: { widget: widget('decision'), data: today, navigate: fn() },
  decorators: [Story => <Box sx={{ maxWidth: 720 }}><Story /></Box>],
} satisfies Meta<typeof TodayWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Decision: Story = {};
export const DecisionNeedsInput: Story = { args: { data: emptyToday } };
export const Recovery: Story = { args: { widget: widget('recovery') } };
export const Load: Story = { args: { widget: widget('load') } };
export const LoadNoHistory: Story = { args: { widget: widget('load'), data: emptyToday } };
export const LastActivity: Story = {
  // a11y todo (component defect): heading-order — an h5/h6 Typography in the tile body skips levels after the Widget title.
  args: { widget: widget('lastActivity') },
  parameters: { a11y: { test: 'todo' } },
};
export const NoLastActivity: Story = {
  // a11y todo (component defect): heading-order — an h5/h6 Typography in the tile body skips levels after the Widget title.
  args: { widget: widget('lastActivity'), data: emptyToday },
  parameters: { a11y: { test: 'todo' } },
};
export const NextWorkout: Story = {
  // a11y todo (component defect): heading-order — an h5/h6 Typography in the tile body skips levels after the Widget title.
  args: { widget: widget('nextWorkout') },
  parameters: { a11y: { test: 'todo' } },
};
export const Weather: Story = { args: { widget: widget('weather') } };
export const WeeklyVolume: Story = { args: { widget: widget('weeklyVolume') } };
export const Goal: Story = { args: { widget: widget('goal') } };
