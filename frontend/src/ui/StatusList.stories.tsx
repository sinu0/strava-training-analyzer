import DirectionsBikeIcon from '@mui/icons-material/DirectionsBikeOutlined';
import HotelIcon from '@mui/icons-material/HotelOutlined';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeartOutlined';
import { Box } from '@mui/material';

import EmptyValue from './EmptyValue';
import ProgressTrack from './ProgressTrack';
import { StatusList, StatusRow } from './StatusList';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Divided list that replaces a mosaic of equal cards — the page reads top-down along one axis.
 *
 * - Do: one fact per row: icon, label, short description, value on the right.
 * - Do: give `to` when the row opens a detail; the whole row becomes a link with an arrow.
 * - Do: show missing values with `EmptyValue`, not a warning.
 * - Don't: nest cards or buttons inside a row that has `to`.
 */
const meta = {
  title: 'UI/StatusList',
  component: StatusList,
  args: { ariaLabel: 'Stan dnia', children: null },
  decorators: [(Story) => <Box sx={{ maxWidth: 560 }}><Story /></Box>],
} satisfies Meta<typeof StatusList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <StatusList {...args}>
      <StatusRow icon={<DirectionsBikeIcon />} label="Morning Ride" description="10.11.2026 · 34,4 km · 1:37:12" to="/activities/1">
        <StatusPill label="Wykonany" tone="success" variant="outline" size="sm" />
      </StatusRow>
      <StatusRow icon={<HotelIcon />} label="Sen" description="Poranny check-in">
        <Box sx={{ width: 120 }}><ProgressTrack value={80} ariaLabel="Sen 4 z 5" /></Box>
      </StatusRow>
      <StatusRow icon={<MonitorHeartIcon />} label="HRV" description="Ostatnie 7 dni">
        <EmptyValue label="Brak danych" showLabel />
      </StatusRow>
    </StatusList>
  ),
};

export const AllEmpty: Story = {
  render: (args) => (
    <StatusList {...args}>
      <StatusRow label="Obciążenie" description="CTL / ATL"><EmptyValue label="Brak oceny" showLabel /></StatusRow>
      <StatusRow label="Gotowość"><EmptyValue label="Brak oceny" showLabel /></StatusRow>
      <StatusRow label="Forma"><EmptyValue label="Brak oceny" showLabel /></StatusRow>
    </StatusList>
  ),
};

export const Mobile: Story = { ...Playground, globals: { viewport: { value: 'mobile1', isRotated: false } } };
