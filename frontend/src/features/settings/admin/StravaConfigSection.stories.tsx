import { fn } from 'storybook/test';

import { stravaConfig } from '@/storybook/fixtures/admin';

import StravaConfigSection from './StravaConfigSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Strava API credentials: current config with its source (database or environment), inputs for
 * client ID / secret / webhook token, and actions to save, connect the account and reset to env.
 * Secrets are never shown — only "set / not set".
 *
 * Used in Settings → Integrations (`features/settings/tabs/IntegrationsTab.tsx`), which owns the input state.
 *
 * Key props: `stravaConfig`, `configLoading`, `profileConnected`, the three input values + change
 * handlers, the `*Pending` flags, `canStartStravaConnect`, `onSaveConfig`, `onConnectStrava`, `onResetConfig`.
 *
 * Do: keep the inputs controlled by the parent. Don't: echo a stored secret back into an input.
 */
const meta = {
  title: 'Components/admin/StravaConfigSection',
  component: StravaConfigSection,
  args: {
    configLoading: false,
    stravaConfig,
    profileConnected: true,
    clientId: '',
    clientSecret: '',
    webhookToken: '',
    redirectUri: '',
    connectPending: false,
    updatePending: false,
    resetPending: false,
    canStartStravaConnect: true,
    onClientIdChange: fn(),
    onClientSecretChange: fn(),
    onWebhookTokenChange: fn(),
    onRedirectUriChange: fn(),
    onSaveConfig: fn(),
    onConnectStrava: fn(),
    onResetConfig: fn(),
  },
} satisfies Meta<typeof StravaConfigSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { args: { configLoading: true } };

/** Fresh install: nothing configured, account not connected. */
export const NotConfigured: Story = {
  args: {
    profileConnected: false,
    canStartStravaConnect: false,
    stravaConfig: { clientId: '', clientIdSource: 'env', hasClientSecret: false, clientSecretSource: 'env', hasWebhookToken: false, webhookTokenSource: 'env', redirectUri: 'http://localhost:8080/api/auth/strava/callback', redirectUriSource: 'env' },
  },
};

/** Config request failed / not loaded. */
export const MissingData: Story = { args: { stravaConfig: undefined, profileConnected: undefined } };

export const Saving: Story = { args: { clientId: '654321', clientSecret: 'secret', updatePending: true } };
