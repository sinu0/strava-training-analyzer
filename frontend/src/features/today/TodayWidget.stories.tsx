import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { toProfileSegments } from '@/components/training/workoutChartUtils';
import { emptyToday, today } from '@/storybook/fixtures/today';
import { sweetSpotSteps } from '@/storybook/fixtures/training';
import type { DashboardWidget, DashboardWidgetType } from '@/types/uiPreferences';
import { StatusList } from '@/ui';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import TodayWidget from './TodayWidget';

import type { Meta, StoryObj } from '@storybook/react-vite';

const widget = (type: DashboardWidgetType): DashboardWidget =>
  DEFAULT_UI_PREFERENCES.dashboard.widgets.find(item => item.type === type) ?? { id: type, type, order: 0, span: 4, settings: {} };

/**
 * One item of the Today dashboard, chosen by `widget.type`: `lastActivity` is a section (display-italic ride
 * name, three numbers, route preview, „Zobacz szczegóły”); every other type is one `StatusRow` — `decision`
 * (why the hero recommends what it does: evidence + data caveats, data-basis pill), `recovery`, `load`,
 * `nextWorkout` (with its power profile, links to the workout), `weather`, `weeklyVolume`, `goal`.
 *
 * Data: props only — `data` is the `GET /v2/today` response (`useToday`), `widget` comes from
 * `useUiPreferences`; `navigate` is the router's navigate function; `breakWeeks` and `nextProfile` come from
 * TodayPage (`breakWeeks`, `useNextWorkoutProfile`).
 * Built from `@/ui` `StatusRow`, `Metric`, `EmptyValue`, `StatusPill`, `PowerProfileThumb`;
 * `components/activity/LightweightRoutePreview`.
 *
 * Do: render rows inside a `StatusList` (TodayPage does). Don't: fetch data inside an item — extend `/v2/today` instead.
 */const meta = {
  title: 'Features/today/TodayWidget',
  component: TodayWidget,
  args: { widget: widget('decision'), data: today, navigate: fn() },
  decorators: [(Story, { args }) => <Box sx={{ maxWidth: 720 }}>{args.widget.type === 'lastActivity' ? <Story /> : <StatusList><Story /></StatusList>}</Box>],
} satisfies Meta<typeof TodayWidget>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Decision: Story = {};
export const DecisionNeedsInput: Story = { args: { data: emptyToday } };
export const Recovery: Story = { args: { widget: widget('recovery') } };
export const RecoveryNoScore: Story = { args: { widget: widget('recovery'), data: emptyToday } };
/** Last ride nine weeks ago: the break replaces „Brak oceny”. */
export const RecoveryAfterBreak: Story = { args: { widget: widget('recovery'), data: emptyToday, breakWeeks: 9 } };
export const Load: Story = { args: { widget: widget('load') } };
export const LoadNoHistory: Story = { args: { widget: widget('load'), data: emptyToday } };
export const LastActivity: Story = {
  args: { widget: widget('lastActivity') },
};
export const NoLastActivity: Story = {
  args: { widget: widget('lastActivity'), data: emptyToday },
};
export const NextWorkout: Story = {
  args: { widget: widget('nextWorkout'), nextProfile: toProfileSegments(sweetSpotSteps) },
};
export const NoNextWorkout: Story = { args: { widget: widget('nextWorkout'), data: emptyToday } };
export const Weather: Story = { args: { widget: widget('weather') } };
export const WeeklyVolume: Story = { args: { widget: widget('weeklyVolume') } };
export const Goal: Story = { args: { widget: widget('goal') } };
