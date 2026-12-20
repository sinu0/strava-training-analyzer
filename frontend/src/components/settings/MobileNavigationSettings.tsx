import CheckIcon from '@mui/icons-material/Check';
import { Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import SettingsSection from '@/components/settings/SettingsSection';
import { useI18n } from '@/i18n';
import { PRIMARY_NAVIGATION } from '@/navigation/appNavigation';
import type { UiPreferences } from '@/types/uiPreferences';
import { ToggleGroup } from '@/ui';

interface MobileNavigationSettingsProps {
  preferences: UiPreferences;
  saving?: boolean;
  onSave: (preferences: UiPreferences) => Promise<void> | void;
  headingLevel?: 'h2' | 'h3';
}

/** Pick exactly four bottom-bar shortcuts: multi-select pills (check + orange ring), one quiet save. */
export default function MobileNavigationSettings({
  preferences,
  saving = false,
  onSave,
  headingLevel,
}: MobileNavigationSettingsProps) {
  const { t } = useI18n();
  const [selected, setSelected] = useState(preferences.mobileNavigation);
  const [saveError, setSaveError] = useState<string>();
  const missingCount = 4 - selected.length;

  const toggle = (path: string) => {
    setSaveError(undefined);
    setSelected((current) => {
      if (current.includes(path)) return current.filter((item) => item !== path);
      if (current.length >= 4) return current;
      return [...current, path];
    });
  };

  const save = async () => {
    setSaveError(undefined);
    try {
      await onSave({ ...preferences, mobileNavigation: selected });
    } catch {
      setSaveError(t('mobileShortcuts.saveError'));
    }
  };

  return (
    <SettingsSection level={headingLevel} title={t('mobileShortcuts.title')} description={t('mobileShortcuts.description')}>
      <ToggleGroup
        ariaLabel={t('mobileShortcuts.title')}
        value={selected}
        onChange={toggle}
        items={PRIMARY_NAVIGATION.map((item) => ({
          value: item.path,
          label: t(`nav.${item.key}.label`),
          icon: selected.includes(item.path) ? <CheckIcon aria-hidden /> : item.icon,
        }))}
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' }, mt: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
          {missingCount === 0 ? t('mobileShortcuts.complete') : t('mobileShortcuts.missing', { count: missingCount })}
        </Typography>
        <Button variant="outlined" disabled={missingCount !== 0 || saving} onClick={() => void save()}>
          {t('mobileShortcuts.save')}
        </Button>
      </Stack>
      {!!saveError && <Typography role="alert" variant="body2" color="error.main" sx={{ mt: 1.5 }}>{saveError}</Typography>}
    </SettingsSection>
  );
}
