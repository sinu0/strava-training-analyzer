import DirectionsBikeIcon from '@mui/icons-material/DirectionsBikeOutlined';
import HotelIcon from '@mui/icons-material/HotelOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeartOutlined';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Box, Button, Typography } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

import EmptyValue from './EmptyValue';
import ProgressTrack from './ProgressTrack';
import { StatusItem, StatusList, StatusRow } from './StatusList';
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

/** `plain`: compact rows without lines and quiet labels — the session totals of the trainer cockpit (mockup `workout-player`). */
export const Plain: Story = {
  parameters: { mockup: { src: 'redesign/workout-player.webp', rect: [1222, 92, 300, 150] } satisfies MockupCrop },
  decorators: [(Story) => <Box sx={{ width: 300 }}><Story /></Box>],
  render: () => (
    <StatusList variant="plain" ariaLabel="Podsumowanie sesji">
      <StatusRow icon={<TimerOutlinedIcon />} label="Czas treningu">
        <Typography variant="h4" component="span">14:12</Typography>
        <Typography variant="h4" component="span" color="text.secondary" sx={{ ml: 0.75 }}>/ 45:00</Typography>
      </StatusRow>
      <StatusRow icon={<DirectionsBikeIcon />} label="Dystans"><Typography variant="h4" component="span">7,4 km</Typography></StatusRow>
      <StatusRow icon={<MonitorHeartIcon />} label="Energia"><Typography variant="h4" component="span">182 kJ</Typography></StatusRow>
      <StatusRow icon={<LayersOutlinedIcon />} label="TSS"><Typography variant="h4" component="span">16</Typography></StatusRow>
    </StatusList>
  ),
};

/** `ordered` + `StatusItem`: free-form numbered rows (ride segments); `highlighted` tints the row whose route the map shows. */
export const OrderedItems: Story = {
  render: () => (
    <StatusList ordered ariaLabel="Segmenty przejazdu">
      {['Podjazd pod Kocierz', 'Zjazd do Żywca'].map((name, index) => (
        <StatusItem key={name} highlighted={index === 0} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Typography variant="subtitle1" component="p" sx={{ flex: 1 }}>{index + 1}. {name}</Typography>
          <Button size="small">Analizuj</Button>
        </StatusItem>
      ))}
    </StatusList>
  ),
};
