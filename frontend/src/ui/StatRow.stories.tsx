import BoltIcon from '@mui/icons-material/Bolt';
import FavoriteIcon from '@mui/icons-material/Favorite';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';

import { NO_DATA, RIDE } from '@/storybook/fixtures/ui';

import StatRow, { type StatRowItem } from './StatRow';

import type { Meta, StoryObj } from '@storybook/react-vite';

const ITEMS: StatRowItem[] = [
  { id: 'km', icon: <RouteOutlinedIcon />, value: RIDE.distanceKm, unit: 'km', label: 'Distance' },
  { id: 'time', icon: <TimerOutlinedIcon />, value: RIDE.duration, unit: 'h', label: 'Moving time' },
  { id: 'np', icon: <BoltIcon />, value: RIDE.normalizedPowerW, unit: 'W NP', tone: 'warning', label: 'Normalized power' },
  { id: 'kcal', icon: <LocalFireDepartmentOutlinedIcon />, value: RIDE.kcal, unit: 'kcal', tone: 'error', label: 'Energy' },
];

/**
 * A strip of icon + value + unit items ("57.5 km · 2:06 h · 231 W"), used for session summaries such as
 * `features/workout/cockpit/SessionStats`.
 *
 * - `muted` (default): its own tinted panel, for a summary inside a card. `plain`: no panel, when the parent already frames it.
 * - Do: give each item a `label` — it becomes the accessible name, since the icon alone is decorative.
 * - Do: keep it to 3–5 items; it wraps on phones.
 * - Don't: show missing values as 0 — use "—" and drop the unit.
 */
const meta = {
  title: 'UI/StatRow',
  component: StatRow,
  args: { items: ITEMS, variant: 'muted' },
  argTypes: { variant: { control: 'inline-radio', options: ['muted', 'plain'] } },
} satisfies Meta<typeof StatRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Plain: Story = { args: { variant: 'plain' } };

export const MissingData: Story = {
  args: {
    items: [
      ITEMS[0]!,
      { id: 'hr', icon: <FavoriteIcon />, value: NO_DATA, tone: 'error', label: 'Avg heart rate' },
      { id: 'np', icon: <BoltIcon />, value: NO_DATA, tone: 'warning', label: 'Normalized power' },
    ],
  },
};
