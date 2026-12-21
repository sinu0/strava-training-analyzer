import { useCallback, useState } from 'react';

import { useProfile } from '@/features/profile/useProfile';
import StravaConfigSection from '@/features/settings/admin/StravaConfigSection';
import { storedRedirectUri } from '@/features/settings/stravaRedirectUri';
import { useResetStravaConfig, useStravaConfig, useStravaConnect, useUpdateStravaConfig } from '@/features/settings/useStravaConfig';

export default function IntegrationsTab() {
  const { data: profile } = useProfile();
  const { data: stravaConfig, isLoading: configLoading } = useStravaConfig();
  const connectStrava = useStravaConnect();
  const updateConfig = useUpdateStravaConfig();
  const resetConfig = useResetStravaConfig();
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [webhookToken, setWebhookToken] = useState('');
  // null = untouched; '' = clear the app-stored value (fall back to env)
  const [redirectUriEdit, setRedirectUriEdit] = useState<string | null>(null);
  const storedUri = storedRedirectUri(stravaConfig);

  const handleSaveConfig = useCallback(() => {
    const params: Record<string, string> = {};
    if (clientId.trim()) params.clientId = clientId.trim();
    if (clientSecret.trim()) params.clientSecret = clientSecret.trim();
    if (webhookToken.trim()) params.webhookToken = webhookToken.trim();
    if (redirectUriEdit !== null && redirectUriEdit.trim() !== storedUri) params.redirectUri = redirectUriEdit.trim();
    if (Object.keys(params).length === 0) return;

    updateConfig.mutate(params, {
      onSuccess: () => {
        setClientId('');
        setClientSecret('');
        setWebhookToken('');
        setRedirectUriEdit(null);
      },
    });
  }, [clientId, clientSecret, redirectUriEdit, storedUri, updateConfig, webhookToken]);

  const handleConnectStrava = useCallback(() => {
    connectStrava.mutate(undefined, {
      onSuccess: ({ url }) => { window.location.assign(url); },
    });
  }, [connectStrava]);

  return (
    <StravaConfigSection
      configLoading={configLoading}
      stravaConfig={stravaConfig}
      profileConnected={profile?.stravaConnected}
      clientId={clientId}
      clientSecret={clientSecret}
      webhookToken={webhookToken}
      redirectUri={redirectUriEdit ?? storedUri}
      connectPending={connectStrava.isPending}
      updatePending={updateConfig.isPending}
      resetPending={resetConfig.isPending}
      canStartStravaConnect={Boolean(stravaConfig?.clientId && stravaConfig?.hasClientSecret)}
      onClientIdChange={setClientId}
      onClientSecretChange={setClientSecret}
      onWebhookTokenChange={setWebhookToken}
      onRedirectUriChange={setRedirectUriEdit}
      onSaveConfig={handleSaveConfig}
      onConnectStrava={handleConnectStrava}
      onResetConfig={() => resetConfig.mutate(undefined, { onSuccess: () => setRedirectUriEdit(null) })}
    />
  );
}
