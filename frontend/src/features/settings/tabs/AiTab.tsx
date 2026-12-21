import AiStatusSection from '@/features/settings/admin/AiStatusSection';
import AiCoachingStyleSettings from '@/features/settings/preferences/AiCoachingStyleSettings';
import AiLanguageSettings from '@/features/settings/preferences/AiLanguageSettings';
import AiProviderSettings from '@/features/settings/preferences/AiProviderSettings';
import { useAiStatus, useAiValidationReport, useRunAiBatch } from '@/hooks/useAi';
import { SettingsStack } from '@/ui';

export default function AiTab() {
  const { data: aiStatus } = useAiStatus();
  const { data: aiValidation } = useAiValidationReport();
  const runAiBatch = useRunAiBatch();

  return (
    <SettingsStack>
      <AiProviderSettings />
      <AiLanguageSettings />
      <AiCoachingStyleSettings />
      <AiStatusSection
        aiStatus={aiStatus}
        aiValidation={aiValidation}
        runAiBatchPending={runAiBatch.isPending}
        runAiBatchData={runAiBatch.data}
        runAiBatchError={runAiBatch.error}
        onRunAiBatch={(skipToday) => runAiBatch.mutate(skipToday)}
      />
    </SettingsStack>
  );
}
