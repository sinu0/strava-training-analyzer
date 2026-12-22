import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';
import AiTextsSettings from '@/features/settings/preferences/AiTextsSettings';
import { I18nProvider } from '@/i18n';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

const api = vi.mocked(apiClient);
const SAVED = { baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-6', apiKeySaved: true, textsEnabled: false };

function renderSwitch(provider: object) {
  api.get.mockResolvedValue({ data: provider });
  render(<QueryClientProvider client={new QueryClient()}><I18nProvider><AiTextsSettings /></I18nProvider></QueryClientProvider>);
  return screen.getByRole('switch', { name: 'Opis dnia i komentarze do jazd' });
}

describe('AiTextsSettings', () => {
  beforeEach(() => vi.clearAllMocks());

  it('turns the texts on for the saved provider', async () => {
    api.put.mockResolvedValue({ data: { ...SAVED, textsEnabled: true } });
    const control = renderSwitch(SAVED);
    await waitFor(() => expect(control).toHaveProperty('disabled', false));
    expect(control).toHaveProperty('checked', false);

    fireEvent.click(control);

    await waitFor(() => expect(control).toHaveProperty('checked', true));
    expect(api.put).toHaveBeenCalledWith('/v2/ai/provider/texts', undefined, { params: { enabled: true } });
  });

  it('needs a provider first', async () => {
    const control = renderSwitch({ apiKeySaved: false });

    expect(await screen.findByText('Najpierw zapisz dostawcę powyżej.')).toBeDefined();
    expect(control).toHaveProperty('disabled', true);
  });
});
