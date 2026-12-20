import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import IntegrationsTab from './IntegrationsTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Integrations: Strava OAuth app (client id / secret / webhook token with their source: env or database), connect and reset.
 *
 * Data: `useStravaConfig` → `GET /admin/strava-config` (key `['stravaConfig']`), `useProfile` (key `['profile']`, connected flag); mutations `PUT/DELETE /admin/strava-config`, `POST` Strava connect.
 * Built from `features/settings/admin/StravaConfigSection`.
 *
 * Do: never echo stored secrets. Don't: enable connect before id and secret are set.
 */
const meta = {
  title: 'Features/settings/IntegrationsTab',
  component: IntegrationsTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof IntegrationsTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
