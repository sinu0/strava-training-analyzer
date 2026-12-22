import { FormControlLabel, Switch, Typography } from '@mui/material';

import { aiTextsSettingsMessages } from '@/features/settings/preferences/messages';
import { useAiProvider, useEnableAiTexts } from '@/features/settings/useAiProvider';
import { SettingsSection } from '@/ui';

/** The switch that lets the app send training numbers to the saved provider; off until the athlete turns it on. */
export default function AiTextsSettings() {
  const t = aiTextsSettingsMessages.useT();
  const { data: provider } = useAiProvider();
  const enable = useEnableAiTexts();
  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <FormControlLabel
        label={t('switch')}
        disabled={!provider?.baseUrl || enable.isPending}
        control={<Switch checked={Boolean(provider?.textsEnabled)} onChange={(event) => enable.mutate(event.target.checked)} />}
      />
      {provider && !provider.baseUrl ? <Typography variant="body2">{t('noProvider')}</Typography> : null}
      {enable.isError ? <Typography role="alert" variant="body2" color="error.main">{t('error')}</Typography> : null}
    </SettingsSection>
  );
}
