import AiProviderSettings from '@/features/settings/preferences/AiProviderSettings';
import AiTextsSettings from '@/features/settings/preferences/AiTextsSettings';
import { SettingsStack } from '@/ui';

export default function AiTab() {
  return (
    <SettingsStack>
      <AiProviderSettings />
      <AiTextsSettings />
    </SettingsStack>
  );
}
