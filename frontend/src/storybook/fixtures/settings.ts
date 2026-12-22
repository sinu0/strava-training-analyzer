import type { AiProvider } from '@/features/settings/useAiProvider';
import type { UiPreferences } from '@/types/uiPreferences';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

/** Demo data for settings and the editable dashboard. */
export const uiPreferences: UiPreferences = structuredClone(DEFAULT_UI_PREFERENCES);

/** Three of four mobile shortcuts chosen — the "missing" state of the picker. */
export const uiPreferencesIncomplete: UiPreferences = {
  ...uiPreferences,
  mobileNavigation: ['/', '/activities', '/training'],
};

export const aiProvider: AiProvider = { baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-6', apiKeySaved: true };
