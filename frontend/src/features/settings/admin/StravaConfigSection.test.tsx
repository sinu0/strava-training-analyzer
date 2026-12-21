import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { stravaConfig } from '@/storybook/fixtures/admin';
import theme from '@/theme/theme';

import StravaConfigSection from './StravaConfigSection';

function renderSection(over: Partial<React.ComponentProps<typeof StravaConfigSection>> = {}) {
  const props = {
    configLoading: false, stravaConfig, profileConnected: true,
    clientId: '', clientSecret: '', webhookToken: '', redirectUri: stravaConfig.redirectUri,
    connectPending: false, updatePending: false, resetPending: false, canStartStravaConnect: true,
    onClientIdChange: vi.fn(), onClientSecretChange: vi.fn(), onWebhookTokenChange: vi.fn(),
    onRedirectUriChange: vi.fn(), onSaveConfig: vi.fn(), onConnectStrava: vi.fn(), onResetConfig: vi.fn(),
    ...over,
  };
  render(<ThemeProvider theme={theme}><StravaConfigSection {...props} /></ThemeProvider>);
  return props;
}

describe('StravaConfigSection callback URL', () => {
  it('shows the effective callback URL and lets the user edit it', () => {
    const props = renderSection();
    expect(screen.getAllByText(stravaConfig.redirectUri).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Adres powrotu (callback)'), { target: { value: 'https://a.example/cb' } });
    expect(props.onRedirectUriChange).toHaveBeenCalledWith('https://a.example/cb');
  });

  it('enables save only when the callback URL differs from the stored one', () => {
    renderSection();
    expect((screen.getByRole('button', { name: 'Zapisz' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('enables save after editing the callback URL', () => {
    renderSection({ redirectUri: 'https://changed.example/cb' });
    expect((screen.getByRole('button', { name: 'Zapisz' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
