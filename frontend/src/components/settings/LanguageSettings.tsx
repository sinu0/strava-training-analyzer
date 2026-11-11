import TranslateIcon from '@mui/icons-material/Translate';

import ChoiceCardGroup from '@/components/settings/ChoiceCardGroup';
import { languageSettingsMessages } from '@/components/settings/messages';
import SettingsSection from '@/components/settings/SettingsSection';
import type { Language } from '@/i18n';
import { useI18n } from '@/i18n';

const OPTIONS: Language[] = ['pl', 'en'];

/** Lets people switch the interface language from Settings. */
export default function LanguageSettings() {
  const { language, setLanguage } = useI18n();
  const t = languageSettingsMessages.useT();

  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <ChoiceCardGroup
        value={language}
        ariaLabel={t('ariaLabel')}
        options={OPTIONS.map((option) => ({
          value: option,
          label: t(`${option}.label`),
          description: t(`${option}.description`),
          icon: <TranslateIcon />,
        }))}
        onChange={setLanguage}
      />
    </SettingsSection>
  );
}
