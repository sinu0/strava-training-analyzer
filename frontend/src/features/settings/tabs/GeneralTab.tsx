import { Typography } from '@mui/material';

import { SettingsStack } from '@/components/settings/SettingsSection';
import { settingsMessages } from '@/features/settings/messages';
import LanguageSettings from '@/features/settings/preferences/LanguageSettings';
import MobileNavigationSettings from '@/features/settings/preferences/MobileNavigationSettings';
import ThemeModeSettings from '@/features/settings/preferences/ThemeModeSettings';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { SkeletonCard } from '@/ui';

export default function GeneralTab() {
  const t = settingsMessages.useT();
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();

  return (
    <SettingsStack>
      <ThemeModeSettings />
      <LanguageSettings />
      {preferences.data ? (
        <MobileNavigationSettings
          preferences={preferences.data}
          saving={savePreferences.isPending}
          onSave={async (next) => {
            await savePreferences.mutateAsync(next);
          }}
        />
      ) : preferences.isError ? (
        <Typography variant="body2" color="text.secondary">{t('general.shortcutsError')}</Typography>
      ) : (
        <SkeletonCard height={160} />
      )}
    </SettingsStack>
  );
}
