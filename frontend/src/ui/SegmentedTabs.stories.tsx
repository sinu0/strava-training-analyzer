import BoltIcon from '@mui/icons-material/BoltOutlined';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenterOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import { useState } from 'react';

import SegmentedTabs from './SegmentedTabs';

import type { Meta, StoryObj } from '@storybook/react-vite';

const ITEMS = [
  { value: 'compare', label: 'Porównaj', icon: <CompareArrowsIcon /> },
  { value: 'load', label: 'Obciążenie', icon: <ShowChartIcon /> },
  { value: 'power', label: 'Moc', icon: <BoltIcon /> },
  { value: 'form', label: 'Forma dnia', icon: <FitnessCenterIcon /> },
];

/**
 * In-screen navigation between views of one area (Analysis: compare / load / power / day form).
 * The active tab is orange with a 3 px indicator; on the phone the row scrolls.
 *
 * - Do: keep 2–6 short labels; icons are optional but use them for all tabs or none.
 * - Don't: use it for filters (use chips) or app navigation (`IconRail`).
 */
const meta = {
  title: 'UI/SegmentedTabs',
  component: SegmentedTabs,
  args: { items: ITEMS, value: 'compare', ariaLabel: 'Widoki analizy', onChange: () => {} },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <SegmentedTabs {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof SegmentedTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TextOnly: Story = { args: { items: ITEMS.map(({ value, label }) => ({ value, label })) } };

export const Mobile: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };
