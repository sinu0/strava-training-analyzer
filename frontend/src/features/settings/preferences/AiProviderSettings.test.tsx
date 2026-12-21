import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';
import AiProviderSettings from '@/features/settings/preferences/AiProviderSettings';
import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const api = vi.mocked(apiClient);
const CLAUDE = { baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-6', apiKeySaved: true };

function renderSettings(saved: object) {
  api.get.mockResolvedValue({ data: saved });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}><I18nProvider><AiProviderSettings /></I18nProvider></ThemeProvider>
    </QueryClientProvider>,
  );
}

async function choose(option: string) {
  const select = screen.getByRole('combobox', { name: 'Dostawca' });
  await waitFor(() => expect(select.getAttribute('aria-disabled')).toBeNull());
  fireEvent.mouseDown(select);
  fireEvent.click(within(screen.getByRole('listbox')).getByText(option));
}
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const saveButton = () => screen.getByRole('button', { name: 'Zapisz i sprawdź' });

describe('AiProviderSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('saves a new provider, checks it and clears the key field', async () => {
    renderSettings({ apiKeySaved: false });
    api.put.mockResolvedValue({ data: CLAUDE });
    api.post.mockResolvedValue({ data: { status: 'OK' } });
    expect(saveButton()).toHaveProperty('disabled', true);

    await choose('Claude (Anthropic)');
    type('Klucz API', ' key-1 ');
    fireEvent.click(saveButton());

    expect(await screen.findByText('Zapisano. Połączenie działa.')).toBeDefined();
    expect(api.put).toHaveBeenCalledWith('/v2/ai/provider', { baseUrl: CLAUDE.baseUrl, model: CLAUDE.model, apiKey: 'key-1' });
    expect(api.post).toHaveBeenCalledWith('/v2/ai/provider/check');
    expect(screen.getByLabelText('Klucz API')).toHaveProperty('value', '');
    expect(screen.getByText(/Klucz jest zapisany/)).toBeDefined();
  });

  it('explains a refusal with the provider\'s own words', async () => {
    renderSettings(CLAUDE);
    api.put.mockResolvedValue({ data: CLAUDE });
    api.post.mockResolvedValue({ data: { status: 'REJECTED', message: 'Your credit balance is too low' } });

    await screen.findByText(/Klucz jest zapisany/);
    fireEvent.click(saveButton());

    expect(await screen.findByText(/dostawca odrzucił zapytanie. \(Your credit balance is too low\)/)).toBeDefined();
  });

  it('asks for a new key when the provider changes', async () => {
    renderSettings(CLAUDE);
    await screen.findByText(/Klucz jest zapisany/);

    await choose('Inny (API zgodne z OpenAI)');
    expect(screen.queryByText(/Klucz jest zapisany/)).toBeNull();
    expect(saveButton()).toHaveProperty('disabled', true);

    type('Adres API', 'https://api.example.com/v1');
    type('Model', 'model-1');
    expect(saveButton()).toHaveProperty('disabled', false);
  });

  it('keeps the typed values when saving fails', async () => {
    renderSettings(CLAUDE);
    api.put.mockRejectedValue(new Error('boom'));
    await screen.findByText(/Klucz jest zapisany/);
    type('Model', 'other-model');
    fireEvent.click(saveButton());

    expect(await screen.findByText(/Nie udało się zapisać/)).toBeDefined();
    expect(screen.getByLabelText('Model')).toHaveProperty('value', 'other-model');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('removes the provider after confirmation', async () => {
    renderSettings(CLAUDE);
    api.delete.mockResolvedValue({ data: undefined });

    fireEvent.click(await screen.findByRole('button', { name: 'Usuń dostawcę' }));
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Usuń dostawcę' }));

    await waitFor(() => expect(screen.queryByLabelText('Klucz API')).toBeNull());
    expect(api.delete).toHaveBeenCalledWith('/v2/ai/provider');
  });
});
