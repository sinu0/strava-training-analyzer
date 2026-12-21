import KeyIcon from '@mui/icons-material/KeyOutlined';
import LinkIcon from '@mui/icons-material/Link';
import PersonIcon from '@mui/icons-material/PersonOutlineOutlined';
import WebhookIcon from '@mui/icons-material/WebhookOutlined';
import { Box, Button, CircularProgress, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { useState } from 'react';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import { adminMessages } from '@/features/settings/admin/messages';
import { storedRedirectUri } from '@/features/settings/stravaRedirectUri';
import { SettingsSection, SettingsStack, EmptyValue, StatusList, StatusPill, StatusRow } from '@/ui';

export interface StravaConfig {
  clientId: string;
  clientIdSource: string;
  hasClientSecret: boolean;
  clientSecretSource: string;
  hasWebhookToken: boolean;
  webhookTokenSource: string;
  redirectUri: string;
  redirectUriSource: string;
}

export interface StravaConfigSectionProps {
  configLoading: boolean;
  stravaConfig: StravaConfig | undefined;
  profileConnected: boolean | undefined;
  clientId: string;
  clientSecret: string;
  webhookToken: string;
  /** Callback URL shown in the input: the app-stored value (or the user's edit); empty when it comes from env. */
  redirectUri: string;
  connectPending: boolean;
  updatePending: boolean;
  resetPending: boolean;
  canStartStravaConnect: boolean;
  onClientIdChange: (value: string) => void;
  onClientSecretChange: (value: string) => void;
  onWebhookTokenChange: (value: string) => void;
  onRedirectUriChange: (value: string) => void;
  onSaveConfig: () => void;
  onConnectStrava: () => void;
  onResetConfig: () => void;
}

/** Strava account + OAuth2 credentials: status rows with calm values, one primary "connect", then the edit form. */
export default function StravaConfigSection({
  configLoading,
  stravaConfig,
  profileConnected,
  clientId,
  clientSecret,
  webhookToken,
  redirectUri,
  connectPending,
  updatePending,
  resetPending,
  canStartStravaConnect,
  onClientIdChange,
  onClientSecretChange,
  onWebhookTokenChange,
  onRedirectUriChange,
  onSaveConfig,
  onConnectStrava,
  onResetConfig,
}: StravaConfigSectionProps) {
  const t = adminMessages.useT();
  const source = (value: string | undefined) => (stravaConfig
    ? (value === 'db' ? t('stravaConfig.sourceDb') : t('stravaConfig.sourceEnv'))
    : undefined);
  const secret = (set: boolean | undefined) => (set
    ? <Typography variant="body2"><strong>{t('stravaConfig.valueSet')}</strong></Typography>
    : <EmptyValue label={t('stravaConfig.valueMissing')} showLabel />);

  const [confirmingReset, setConfirmingReset] = useState(false);
  const redirectUriDirty = redirectUri.trim() !== storedRedirectUri(stravaConfig);

  return (
    <SettingsStack>
      <SettingsSection title={t('stravaConfig.title')} description={`${t('stravaConfig.subtitle')} · ${t('stravaConfig.caption')}`}>
        {configLoading ? (
          <CircularProgress size={20} sx={{ display: 'block', mx: 'auto', my: 2 }} />
        ) : (
          <>
            <StatusList ariaLabel={t('stravaConfig.currentStatus')}>
              <StatusRow icon={<PersonIcon />} label={t('stravaConfig.account')} >
                {profileConnected
                  ? <StatusPill label={t('stravaConfig.accountConnected')} tone="success" variant="outline" size="sm" dot />
                  : <StatusPill label={t('stravaConfig.accountDisconnected')} variant="outline" size="sm" />}
              </StatusRow>
              <StatusRow icon={<KeyIcon />} label={t('stravaConfig.clientId')} description={source(stravaConfig?.clientIdSource)}>
                {stravaConfig?.clientId
                  ? <Typography variant="body2"><strong>{`${stravaConfig.clientId.slice(0, 4)}…`}</strong></Typography>
                  : <EmptyValue label={t('stravaConfig.valueMissing')} showLabel />}
              </StatusRow>
              <StatusRow icon={<KeyIcon />} label={t('stravaConfig.clientSecret')} description={source(stravaConfig?.clientSecretSource)}>
                {secret(stravaConfig?.hasClientSecret)}
              </StatusRow>
              <StatusRow icon={<WebhookIcon />} label={t('stravaConfig.webhookToken')} description={source(stravaConfig?.webhookTokenSource)}>
                {secret(stravaConfig?.hasWebhookToken)}
              </StatusRow>
              <StatusRow icon={<LinkIcon />} label={t('stravaConfig.redirectUri')} description={source(stravaConfig?.redirectUriSource)}>
                {stravaConfig?.redirectUri
                  ? <Typography variant="body2" sx={{ wordBreak: 'break-all' }}><strong>{stravaConfig.redirectUri}</strong></Typography>
                  : <EmptyValue label={t('stravaConfig.valueMissing')} showLabel />}
              </StatusRow>
            </StatusList>
            <Tooltip title={canStartStravaConnect ? t('stravaConfig.connectTooltipReady') : t('stravaConfig.connectTooltipMissing')}>
              <Box component="span" sx={{ display: 'inline-flex', mt: 2 }}>
                <Button
                  variant="contained"
                  startIcon={connectPending ? <CircularProgress size={16} color="inherit" /> : <LinkIcon />}
                  onClick={onConnectStrava}
                  disabled={connectPending || !canStartStravaConnect}
                >
                  {t('stravaConfig.connect')}
                </Button>
              </Box>
            </Tooltip>
          </>
        )}
      </SettingsSection>

      {configLoading ? null : (
        <SettingsSection title={t('stravaConfig.connectSection')} description={t('stravaConfig.connectTitle')}>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            <TextField
              size="small"
              label={t('stravaConfig.fields.clientIdLabel')}
              placeholder={t('stravaConfig.fields.clientIdPlaceholder')}
              value={clientId}
              onChange={(e) => onClientIdChange(e.target.value)}
              fullWidth
            />
            <TextField
              size="small"
              label={t('stravaConfig.fields.clientSecretLabel')}
              placeholder={t('stravaConfig.fields.clientSecretPlaceholder')}
              type="password"
              value={clientSecret}
              onChange={(e) => onClientSecretChange(e.target.value)}
              fullWidth
            />
            <TextField
              size="small"
              label={t('stravaConfig.fields.webhookTokenLabel')}
              placeholder={t('stravaConfig.fields.webhookTokenPlaceholder')}
              type="password"
              value={webhookToken}
              onChange={(e) => onWebhookTokenChange(e.target.value)}
              fullWidth
            />
            <TextField
              size="small"
              label={t('stravaConfig.fields.redirectUriLabel')}
              placeholder={stravaConfig?.redirectUri}
              helperText={t('stravaConfig.fields.redirectUriHelp')}
              value={redirectUri}
              onChange={(e) => onRedirectUriChange(e.target.value)}
              fullWidth
            />
          </Stack>
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button
              variant="outlined"
              startIcon={updatePending ? <CircularProgress size={16} color="inherit" /> : null}
              onClick={onSaveConfig}
              disabled={updatePending || (!clientId.trim() && !clientSecret.trim() && !webhookToken.trim() && !redirectUriDirty)}
            >
              {t('stravaConfig.save')}
            </Button>
            <Tooltip describeChild title={t('stravaConfig.resetTooltip')}>
              <Button
                startIcon={resetPending ? <CircularProgress size={16} color="inherit" /> : null}
                onClick={() => setConfirmingReset(true)}
                disabled={resetPending}
              >
                {t('stravaConfig.reset')}
              </Button>
            </Tooltip>
          </Stack>
        </SettingsSection>
      )}
      <ConfirmDialog
        open={confirmingReset}
        title={t('stravaConfig.resetConfirmTitle')}
        message={t('stravaConfig.resetConfirmMessage')}
        confirmLabel={t('stravaConfig.reset')}
        onConfirm={() => { setConfirmingReset(false); onResetConfig(); }}
        onClose={() => setConfirmingReset(false)}
      />
    </SettingsStack>
  );
}
