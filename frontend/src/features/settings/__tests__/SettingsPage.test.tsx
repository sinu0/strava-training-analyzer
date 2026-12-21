import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import { cloneElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import SettingsPage from '@/features/settings/SettingsPage';
import theme from '@/theme/theme';
import type { AiModuleStatus } from '@/types/ai';

const mutateConnect = vi.fn();
const mutateSyncRecent = vi.fn();
const mutateRecalculate = vi.fn();
const mutateUpdateProfile = vi.fn();
const rebuildHeatmapState = { mutate: vi.fn(), isPending: false, isSuccess: false, isError: false };
let mockAutoSyncMinutes: number | undefined = 30;
const mutateAutoSync = vi.fn();
const mutateResetStrava = vi.fn();
let mockProfileOverrides: Record<string, unknown> = {};
const mutateAiSettings = vi.fn();
let syncRecentState: { isPending: boolean; isError: boolean; error: unknown };
let mockProfileConnected = true;
let mockAiStatus: AiModuleStatus = {
  enabled: false,
  batchEnabled: true,
  batchCron: '0 0 3 * * *',
  activeProvider: 'ollama',
  activeModel: 'qwen3.6:27b',
  modelAvailable: false,
  providerStatus: 'DISABLED',
  knowledgeStatus: 'DISABLED',
  knowledgeDocuments: 0,
  knowledgeCorpusVersion: null,
  noteQueueStatus: 'DISABLED',
  noteQueueSuspendedUntil: null,
  availableProviders: [],
  availablePredictionTypes: [],
};
let mockStravaConfig = {
  clientId: '12345',
  clientIdSource: 'env',
  hasClientSecret: true,
  clientSecretSource: 'env',
  hasWebhookToken: true,
  webhookTokenSource: 'env',
  redirectUri: 'http://localhost:8080/api/auth/strava/callback',
  redirectUriSource: 'env',
};

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  mutateConnect.mockReset();
  mutateSyncRecent.mockReset();
  mutateUpdateProfile.mockReset();
  rebuildHeatmapState.isSuccess = false;
  rebuildHeatmapState.isError = false;
  rebuildHeatmapState.mutate.mockReset();
  mockAutoSyncMinutes = 30;
  mutateAutoSync.mockReset();
  mutateResetStrava.mockReset();
  mockProfileOverrides = {};
  mutateAiSettings.mockReset();
  syncRecentState = { isPending: false, isError: false, error: null };
  mockProfileConnected = true;
  mockAiStatus = {
    enabled: false,
    batchEnabled: true,
    batchCron: '0 0 3 * * *',
    activeProvider: 'ollama',
    activeModel: 'qwen3.6:27b',
    modelAvailable: false,
    providerStatus: 'DISABLED',
    knowledgeStatus: 'DISABLED',
    knowledgeDocuments: 0,
    knowledgeCorpusVersion: null,
    noteQueueStatus: 'DISABLED',
    noteQueueSuspendedUntil: null,
    availableProviders: [],
    availablePredictionTypes: [],
  };
  mockStravaConfig = {
    clientId: '12345',
    clientIdSource: 'env',
    hasClientSecret: true,
    clientSecretSource: 'env',
    hasWebhookToken: true,
    webhookTokenSource: 'env',
    redirectUri: 'http://localhost:8080/api/auth/strava/callback',
    redirectUriSource: 'env',
  };
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      assign: vi.fn(),
    },
  });
});

vi.mock('@/hooks/useAi', () => ({
  useAiSettings: () => ({
    data: {
      language: 'pl',
      availableLanguages: ['pl', 'en'],
      coachingStyle: 'BALANCED_ADVISOR',
      availableCoachingStyles: ['BALANCED_ADVISOR', 'CONSERVATIVE_SCIENTIST', 'AGGRESSIVE_COACH'],
    },
    isLoading: false,
    isError: false,
  }),
  useUpdateAiSettings: () => ({ mutate: mutateAiSettings, isPending: false, isError: false }),
  useAiStatus: () => ({
    data: mockAiStatus,
    isLoading: false,
  }),
  useAiValidationReport: () => ({
    data: {
      status: 'UNAVAILABLE',
      validSamples: 0,
      rejectedSamples: 0,
      minimumSamples: 20,
      meanAccuracy: null,
      meanConfidence: null,
      calibrationGap: null,
      samplesByType: {},
      provenance: 'POST_PREDICTION_VERIFICATION',
      generatedAt: '2026-09-09T10:00:00Z',
    },
  }),
  useRunAiBatch: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/features/settings/useAiProvider', () => ({
  useAiProvider: () => ({ data: { apiKeySaved: false }, isLoading: false, isError: false }),
  useSaveAiProvider: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false }),
  useCheckAiProvider: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false }),
  useDeleteAiProvider: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

vi.mock('@/features/data/useDataJobs', () => ({
  useCreateImportJob: () => ({ mutate: mutateSyncRecent, ...syncRecentState }),
  useCreateRecalculationJob: () => ({ mutate: mutateRecalculate, isPending: false, isError: false, error: null }),
  useTrackedJob: () => ({ job: undefined, follow: vi.fn() }),
}));
vi.mock('@/features/settings/useSync', () => ({
  useSyncStatus: () => ({
    data: { status: 'idle', timestamp: null, imported: 0, skipped: 0 },
    isLoading: false,
  }),
  useRebuildHeatmap: () => rebuildHeatmapState,
  useAutoSyncConfig: () => ({ data: mockAutoSyncMinutes ? { intervalMinutes: mockAutoSyncMinutes } : undefined }),
  useUpdateAutoSyncConfig: () => ({ mutate: mutateAutoSync, isPending: false }),
}));
vi.mock('@/features/weather/useWeather', () => ({
  useWeatherLocations: () => ({ data: [], isLoading: false }),
  useRefreshAllWeatherCache: () => ({ mutate: vi.fn(), isPending: false }),
  useRefreshWeatherCache: () => ({ mutate: vi.fn(), isPending: false }),
  useWeatherJobStatus: () => ({
    data: {
      status: 'idle',
      lastRunAt: null,
      locationsProcessed: 0,
      locationsFailed: 0,
      errorMessage: null,
    },
  }),
}));
vi.mock('@/features/profile/useProfile', () => ({
  useProfile: () => ({
    data: {
      id: 'profile-1',
      name: 'Jan Testowy',
      email: 'jan@test.pl',
      ftpWatts: 280,
      lthrBpm: null,
      maxHrBpm: null,
      restingHrBpm: null,
      weightKg: 74.2,
      dateOfBirth: null,
      stravaConnected: mockProfileConnected,
      stravaAthleteId: 12345,
      currentZones: [],
      createdAt: '2026-03-27T20:00:00Z',
      updatedAt: '2026-03-27T20:00:00Z',
      ...mockProfileOverrides,
    },
    isLoading: false,
  }),
  useUpdateProfile: () => ({ mutate: mutateUpdateProfile, isPending: false, isError: false }),
}));
vi.mock('@/features/settings/useStravaConfig', () => ({
  useStravaConfig: () => ({
    data: mockStravaConfig,
    isLoading: false,
  }),
  useStravaConnect: () => ({ mutate: mutateConnect, isPending: false }),
  useUpdateStravaConfig: () => ({ mutate: vi.fn(), isPending: false }),
  useResetStravaConfig: () => ({ mutate: mutateResetStrava, isPending: false }),
}));

vi.mock('@/hooks/useUiPreferences', () => ({
  useUiPreferences: () => ({ data: undefined, isError: true }),
  useSaveUiPreferences: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/settings/admin/EquipmentSection', () => ({ default: () => <div>equipment-section</div> }));

function renderSettings(tab?: string) {
  return renderWithProviders(<SettingsPage />, tab ? `/settings?tab=${tab}` : '/settings');
}

function renderWithProviders(ui: React.ReactElement, path = '/settings') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[path]}>{cloneElement(ui)}</MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );

  const view = render(tree());
  return { ...view, refresh: () => view.rerender(tree()) };
}

describe('SettingsPage', () => {
  it('opens on the general tab and switches sections from the navigation', async () => {
    renderSettings();

    expect(screen.getByRole('tab', { name: 'Ogólne' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Język / Language' })).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: 'Integracje' }));

    await waitFor(() => expect(screen.getByText('Konto Strava')).toBeDefined());
    expect(screen.getByRole('tab', { name: 'Integracje' }).getAttribute('aria-selected')).toBe('true');
  });

  it('falls back to the general tab for an unknown tab id', () => {
    renderSettings('nope');

    expect(screen.getByRole('tab', { name: 'Ogólne' }).getAttribute('aria-selected')).toBe('true');
  });

  it('renders connected Strava account status', () => {
    renderSettings('integrations');

    expect(screen.getByText('Połączone')).toBeDefined();
    expect(screen.getByText('Konto Strava')).toBeDefined();
  });

  it('renders disconnected Strava account status', () => {
    mockProfileConnected = false;

    renderSettings('integrations');

    expect(screen.getByText('Niepołączone')).toBeDefined();
  });

  it('disables connect button when Strava credentials are incomplete', () => {
    mockStravaConfig = {
      clientId: '12345',
      clientIdSource: 'env',
      hasClientSecret: false,
      clientSecretSource: 'env',
      hasWebhookToken: true,
      webhookTokenSource: 'env',
      redirectUri: 'http://localhost:8080/api/auth/strava/callback',
      redirectUriSource: 'env',
    };

    renderSettings('integrations');

    expect((screen.getByRole('button', { name: 'Połącz ze Stravą' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts Strava OAuth from the admin panel', () => {
    mutateConnect.mockImplementation((_variables: unknown, options?: { onSuccess?: (data: { url: string }) => void }) => {
      options?.onSuccess?.({ url: 'https://www.strava.com/oauth/authorize?client_id=12345' });
    });

    renderSettings('integrations');

    fireEvent.click(screen.getByRole('button', { name: 'Połącz ze Stravą' }));

    expect(mutateConnect).toHaveBeenCalled();
    expect(window.location.assign).toHaveBeenCalledWith('https://www.strava.com/oauth/authorize?client_id=12345');
  });

  it('shows backend sync error details when sync fails', () => {
    syncRecentState = {
      isPending: false,
      isError: true,
      error: new AxiosError('Request failed', '500', undefined, undefined, {
        data: { message: 'No athlete profile found. Connect Strava first.' },
        status: 500,
        statusText: 'Internal Server Error',
        headers: {},
        config: { headers: {} as never },
      } as never),
    };

    renderSettings('sync');

    expect(screen.getByText('No athlete profile found. Connect Strava first.')).toBeDefined();
  });

  it('starts a recalculation job from the sync tab', () => {
    renderSettings('sync');

    fireEvent.click(screen.getByRole('button', { name: /Przelicz wszystko/i }));

    expect(mutateRecalculate).toHaveBeenCalled();
  });

  it('starts photo backfill from the admin panel', () => {
    renderSettings('sync');

    fireEvent.click(screen.getByRole('button', { name: /Pobierz zdjęcia/i }));

    expect(mutateSyncRecent).toHaveBeenCalledWith('PHOTOS', expect.anything());
  });

  it('never offers to save an auto-sync interval before the stored one has loaded', () => {
    mockAutoSyncMinutes = undefined;
    const { refresh } = renderSettings('sync');
    const field = screen.getByLabelText<HTMLInputElement>('Interwał auto-sync w minutach');
    expect(field.value).toBe('');
    expect(field.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Zapisz' }).disabled).toBe(true);

    mockAutoSyncMinutes = 60;
    refresh();
    expect(field.value).toBe('60');
    fireEvent.change(field, { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz' }));

    expect(mutateAutoSync).toHaveBeenCalledWith(15);
  });

  it('deletes the stored Strava credentials only after a confirmation', () => {
    renderSettings('integrations');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(mutateResetStrava).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset' }));

    expect(mutateResetStrava).toHaveBeenCalled();
  });

  it('explains unavailable AI capabilities and blocks batch actions', () => {
    renderSettings('ai');

    expect(screen.getByText('AI wyłączone')).toBeDefined();
    expect(within(screen.getByText('Baza wiedzy').closest('li')!).getByText('Wyłączona')).toBeDefined();
    expect(within(screen.getByText('Walidacja zaleceń').closest('li')!).getByText('Brak danych')).toBeDefined();
    expect((screen.getByRole('button', { name: 'Generuj wszystkie predykcje' }) as HTMLButtonElement).disabled)
      .toBe(true);
    expect((screen.getByRole('button', { name: 'Generuj brakujące (pomiń dzisiejsze)' }) as HTMLButtonElement).disabled)
      .toBe(true);
  });

  it('shows the active knowledge corpus version when RAG is ready', () => {
    mockAiStatus = {
      ...mockAiStatus,
      enabled: true,
      knowledgeStatus: 'AVAILABLE',
      knowledgeDocuments: 27,
      knowledgeCorpusVersion: '0123456789abcdef',
    };

    renderSettings('ai');

    expect(screen.getByText('Gotowa (27, v 01234567)')).toBeDefined();
  });

  it('saves the AI coaching style', () => {
    renderSettings('ai');

    fireEvent.click(screen.getByRole('button', { name: /^Ostrożny naukowiec/ }));

    expect(mutateAiSettings).toHaveBeenCalledWith({ coachingStyle: 'CONSERVATIVE_SCIENTIST' });
  });

  it('edits athlete thresholds including resting heart rate', () => {
    renderSettings('athlete');

    fireEvent.change(screen.getByLabelText('FTP (W)'), { target: { value: '295' } });
    fireEvent.change(screen.getByLabelText('Tętno spoczynkowe (bpm)'), { target: { value: '48' } });
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz profil' }));

    expect(mutateUpdateProfile).toHaveBeenCalledWith({ ftpWatts: 295, restingHrBpm: 48 }, expect.anything());
  });

  it('keeps an unsaved edit when the profile is refetched, and takes over the fields left alone', () => {
    const { refresh } = renderSettings('athlete');
    fireEvent.change(screen.getByLabelText('FTP (W)'), { target: { value: '295' } });

    mockProfileOverrides = { updatedAt: '2026-03-28T06:00:00Z', maxHrBpm: 190 };
    refresh();

    expect(screen.getByLabelText<HTMLInputElement>('FTP (W)').value).toBe('295');
    expect(screen.getByLabelText<HTMLInputElement>('HRmax (bpm)').value).toBe('190');
  });

  it('blocks saving an out-of-range threshold', () => {
    renderSettings('athlete');

    fireEvent.change(screen.getByLabelText('HRmax (bpm)'), { target: { value: '300' } });

    expect(screen.getByText('Poza zakresem 120–250')).toBeDefined();
    expect((screen.getByRole('button', { name: 'Zapisz profil' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('offers the heatmap rebuild under data maintenance and no FTP-history rebuild', () => {
    renderSettings('maintenance');

    expect(screen.getByRole('button', { name: 'Przebuduj heatmapę' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Odbuduj historię FTP' })).toBeNull();
  });

  it('rebuilds the heatmap only after a confirmation', () => {
    renderSettings('maintenance');

    fireEvent.click(screen.getByRole('button', { name: 'Przebuduj heatmapę' }));
    expect(rebuildHeatmapState.mutate).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Przebuduj heatmapę' }));

    expect(rebuildHeatmapState.mutate).toHaveBeenCalled();
  });

  it('says a refused heatmap rebuild did not start', () => {
    rebuildHeatmapState.isError = true;
    renderSettings('maintenance');

    expect(screen.getByRole('alert').textContent).toContain('Nie uruchomiono');
  });

  it('says the asynchronous heatmap rebuild was started, not finished', () => {
    rebuildHeatmapState.isSuccess = true;
    renderSettings('maintenance');

    expect(screen.getByText('Uruchomiono — mapa uzupełni się w tle')).toBeDefined();
  });
});
