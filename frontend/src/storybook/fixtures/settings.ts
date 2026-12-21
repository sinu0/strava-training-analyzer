import type { AiProvider } from '@/features/settings/useAiProvider';
import type { AiSettings } from '@/types/ai';
import type { UiPreferences } from '@/types/uiPreferences';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

/** Demo data for settings and the editable dashboard. */
export const uiPreferences: UiPreferences = structuredClone(DEFAULT_UI_PREFERENCES);

/** Three of four mobile shortcuts chosen — the "missing" state of the picker. */
export const uiPreferencesIncomplete: UiPreferences = {
  ...uiPreferences,
  mobileNavigation: ['/', '/activities', '/training'],
};

export const aiSettings: AiSettings = {
  language: 'pl',
  coachingStyle: 'BALANCED_ADVISOR',
  availableLanguages: ['pl', 'en'],
  availableCoachingStyles: ['BALANCED_ADVISOR', 'CONSERVATIVE_SCIENTIST', 'AGGRESSIVE_COACH'],
};

export const aiProvider: AiProvider = { baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-6', apiKeySaved: true };

/** TanStack Query key of `useAiSettings()`. */
export const AI_SETTINGS_QUERY_KEY = ['v2', 'ai-settings'] as const;
