import { Typography } from '@mui/material';

import MobileNavigationSettings from '@/features/settings/preferences/MobileNavigationSettings';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { Page } from '@/ui';

import { moreMessages } from './messages';
import MoreView from './MoreView';

/** Adapter of `/more`: UI preferences in, the shortcut picker into `MoreView`. */
export default function MorePage() {
  const t = moreMessages.useT();
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();
  return (
    <Page maxWidth={880}>
      <MoreView shortcuts={preferences.data ? (
        <MobileNavigationSettings
          headingLevel="h2"
          preferences={preferences.data}
          saving={savePreferences.isPending}
          onSave={async (nextPreferences) => {
            await savePreferences.mutateAsync(nextPreferences);
          }}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">{preferences.isError ? t('shortcutsError') : t('shortcutsLoading')}</Typography>
      )} />
    </Page>
  );
}
