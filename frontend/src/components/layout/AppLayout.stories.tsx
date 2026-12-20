import { Stack, Typography } from '@mui/material';
import { Route, Routes } from 'react-router-dom';

import { shellQueries, threeNewActivities } from '@/storybook/fixtures/layout';
import { Panel } from '@/ui';

import AppLayout from './AppLayout';

import type { Meta, StoryObj } from '@storybook/react-vite';

function PlaceholderPage() {
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">Dzisiaj</Typography>
      {['Decyzja na dziś', 'Obciążenie', 'Ostatnia jazda'].map((title) => (
        <Panel key={title} sx={{ pt: 2.5 }}>
          <Typography variant="h6" component="h2">{title}</Typography>
          <Typography variant="body2" color="text.secondary">Treść strony renderowana w &lt;Outlet /&gt;.</Typography>
        </Panel>
      ))}
    </Stack>
  );
}

/**
 * The app shell: skip link, `Sidebar` (icon rail on desktop, temporary drawer below `md`), slim sticky
 * `TopBar`, the routed page in `<main id="main-content">`, `MobileBottomNav` on phones, the "Strava
 * connected" snackbar (`?strava=connected`) and the blocking RPE dialog. Used once, as the layout route
 * in `App.tsx` (`<Route element={<AppLayout />}>`); every page renders inside its `<Outlet />`.
 *
 * Do: keep it a thin composition — page padding comes from `tokens.space.page`, and the bottom padding
 * leaves room for the mobile nav. Don't: import the `@/ui` barrel or heavy hooks here (it is in the
 * entry bundle — see the budget rule in DESIGN_SYSTEM.md); add global UI as lazy children instead.
 */
const meta = {
  title: 'Components/layout/AppLayout',
  component: AppLayout,
  parameters: { layout: 'fullscreen', route: '/', queryData: shellQueries() },
  render: () => (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="*" element={<PlaceholderPage />} />
      </Route>
    </Routes>
  ),
} satisfies Meta<typeof AppLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OtherSection: Story = { parameters: { route: '/training' } };

export const StravaConnectedNotice: Story = { parameters: { route: '/?strava=connected' } };

export const NewActivitiesWaiting: Story = { parameters: { queryData: shellQueries({ check: threeNewActivities }) } };

export const Mobile: Story = { globals: { viewport: { value: 'mobile1', isRotated: false } } };

export const Light: Story = { globals: { theme: 'light' } };

export const MobileLight: Story = { globals: { theme: 'light', viewport: { value: 'mobile1', isRotated: false } } };
