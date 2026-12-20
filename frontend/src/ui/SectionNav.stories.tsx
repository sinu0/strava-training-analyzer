import LinkIcon from '@mui/icons-material/LinkOutlined';
import PersonIcon from '@mui/icons-material/PersonOutlineOutlined';
import SyncIcon from '@mui/icons-material/SyncOutlined';
import TuneIcon from '@mui/icons-material/TuneOutlined';
import { Box, Typography } from '@mui/material';
import { useState } from 'react';

import SectionNav, { sectionPanelProps } from './SectionNav';

import type { Meta, StoryObj } from '@storybook/react-vite';

const ITEMS = [
  { value: 'general', label: 'Ogólne', description: 'Motyw, język i skróty nawigacji', icon: <TuneIcon /> },
  { value: 'athlete', label: 'Profil sportowca', description: 'Progi, tętno i dane osobowe', icon: <PersonIcon /> },
  { value: 'integrations', label: 'Integracje', description: 'Połączenie ze Stravą', icon: <LinkIcon /> },
  { value: 'sync', label: 'Synchronizacja', description: 'Import aktywności i automatyczny sync', icon: <SyncIcon /> },
];

/**
 * Section navigation of a long screen (Settings): a divided vertical list with icon, label and description on desktop,
 * a scrollable tab strip on phones. The tab panel takes `sectionPanelProps(idPrefix, value)`.
 *
 * - Do: put it in a `Panel` beside the content; mount only the active section.
 * - Don't: use it for 2–6 views of one area (`SegmentedTabs`) or for app navigation (`IconRail`).
 */
const meta = {
  title: 'UI/SectionNav',
  component: SectionNav,
  args: { items: ITEMS, value: 'general', ariaLabel: 'Sekcje ustawień', idPrefix: 'demo', onChange: () => {} },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '300px 1fr' }, gap: 3 }}>
        <SectionNav {...args} value={value} onChange={setValue} />
        <Box {...sectionPanelProps(args.idPrefix, value)}><Typography variant="body2">{ITEMS.find((item) => item.value === value)?.description}</Typography></Box>
      </Box>
    );
  },
} satisfies Meta<typeof SectionNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
