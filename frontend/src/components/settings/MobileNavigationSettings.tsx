import CheckIcon from '@mui/icons-material/Check';
import { Box, Button, Stack, ToggleButton, Typography } from '@mui/material';
import { useState } from 'react';

import SettingsSection from '@/components/settings/SettingsSection';
import { useI18n } from '@/i18n';
import { PRIMARY_NAVIGATION } from '@/navigation/appNavigation';
import type { UiPreferences } from '@/types/uiPreferences';
import { useTokens } from '@/ui';

interface MobileNavigationSettingsProps {
  preferences: UiPreferences;
  saving?: boolean;
  onSave: (preferences: UiPreferences) => Promise<void> | void;
  headingLevel?: 'h2' | 'h3';
}

/** Pick exactly four bottom-bar shortcuts: selectable outline chips (check + orange ring), one quiet save. */
export default function MobileNavigationSettings({
  preferences,
  saving = false,
  onSave,
  headingLevel,
}: MobileNavigationSettingsProps) {
  const { t } = useI18n();
  const tokens = useTokens();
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
      <Box role="group" aria-label={t('mobileShortcuts.title')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {PRIMARY_NAVIGATION.map((item) => {
          const on = selected.includes(item.path);
          return (
            <ToggleButton
              key={item.path}
              value={item.path}
              selected={on}
              onChange={() => toggle(item.path)}
              sx={{
                gap: 0.75, px: 1.75, color: 'text.primary', bgcolor: 'transparent',
                border: `1px solid ${tokens.surfaceStrongBorder} !important`,
                '& svg': { fontSize: tokens.icon.md },
                '&.Mui-selected, &.Mui-selected:hover': {
                  bgcolor: tokens.activeOverlay, color: tokens.action.primaryInk, boxShadow: 'none',
                  borderColor: `${tokens.action.primaryInk} !important`,
                },
              }}
            >
              {on ? <CheckIcon aria-hidden /> : item.icon}
              {t(`nav.${item.key}.label`)}
            </ToggleButton>
          );
        })}
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' }, mt: 2 }}>
        <Typography variant="body2" sx={{ flex: 1, color: 'text.secondary' }}>
          {missingCount === 0 ? t('mobileShortcuts.complete') : t('mobileShortcuts.missing', { count: missingCount })}
        </Typography>
        <Button variant="outlined" disabled={missingCount !== 0 || saving} onClick={() => void save()}>
          {t('mobileShortcuts.save')}
        </Button>
      </Stack>
      {!!saveError && <Typography role="alert" variant="body2" sx={{ color: 'error.main', mt: 1.5 }}>{saveError}</Typography>}
    </SettingsSection>
  );
}
