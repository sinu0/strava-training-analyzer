import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';

import ChoiceCardGroup from '@/components/settings/ChoiceCardGroup';
import SettingsSection from '@/components/settings/SettingsSection';
import { useColorMode } from '@/context/ThemeModeContext';
import { useI18n } from '@/i18n';
import type { AppColorMode } from '@/theme/theme';

import type { ReactNode } from 'react';

const OPTIONS: Array<{ mode: AppColorMode; icon: ReactNode }> = [
  { mode: 'dark', icon: <DarkModeOutlinedIcon /> },
  { mode: 'light', icon: <LightModeOutlinedIcon /> },
];

/** Lets people change the persistent color preference from Settings. */
export default function ThemeModeSettings() {
  const { mode, setMode } = useColorMode();
  const { t } = useI18n();

  return (
    <SettingsSection title={t('themeSettings.title')} description={t('themeSettings.description')}>
      <ChoiceCardGroup
        value={mode}
        ariaLabel={t('themeSettings.ariaLabel')}
        options={OPTIONS.map((option) => ({
          value: option.mode,
          label: t(`themeSettings.${option.mode}.label`),
          description: t(`themeSettings.${option.mode}.description`),
          icon: option.icon,
        }))}
        onChange={setMode}
      />
    </SettingsSection>
  );
}
