import { Typography } from '@mui/material';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import MoreView from '@/features/more/MoreView';
import MobileNavigationSettings from '@/features/settings/preferences/MobileNavigationSettings';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** More `/more` in the real shell: the divided-list pattern (no mockup), props-only `MoreView`. */
const meta = {
  title: 'Reference/Screens/More',
  parameters: { layout: 'fullscreen', route: '/more' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen({ loading = false }: { loading?: boolean }) {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/more" element={(
          <MoreView shortcuts={loading
            ? <Typography variant="body2" color="text.secondary">Wczytywanie skrótów mobilnych…</Typography>
            : <MobileNavigationSettings headingLevel="h2" preferences={DEFAULT_UI_PREFERENCES} saving={false} onSave={async () => undefined} />} />
        )} />
      </Route>
    </Routes>
  );
}

export const Default: Story = { render: () => <Screen /> };
export const ShortcutsLoading: Story = { render: () => <Screen loading /> };
export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
