import { Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import { aiProviderSettingsMessages } from '@/features/settings/preferences/messages';
import { useAiProvider, useCheckAiProvider, useDeleteAiProvider, useSaveAiProvider } from '@/features/settings/useAiProvider';
import { SettingsSection } from '@/ui';

const OTHER = 'other';
const PROVIDERS = [
  { id: 'anthropic', label: 'Claude (Anthropic)', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-6' },
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: '' },
  { id: 'mistral', label: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', model: '' },
];

interface Edits {
  provider?: string;
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}

const providerOf = (baseUrl: string | undefined) => (baseUrl ? PROVIDERS.find((p) => p.baseUrl === baseUrl)?.id ?? OTHER : '');

/** Address, model and key of the AI provider; the backend keeps the key encrypted and never returns it. */
export default function AiProviderSettings() {
  const t = aiProviderSettingsMessages.useT();
  const { data: saved, isLoading, isError } = useAiProvider();
  const save = useSaveAiProvider();
  const check = useCheckAiProvider();
  const remove = useDeleteAiProvider();
  const [edits, setEdits] = useState<Edits>({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const provider = edits.provider ?? providerOf(saved?.baseUrl);
  const baseUrl = (edits.baseUrl ?? saved?.baseUrl ?? '').trim();
  const model = (edits.model ?? saved?.model ?? '').trim();
  const keyKept = Boolean(saved?.apiKeySaved) && baseUrl === saved?.baseUrl;
  const busy = save.isPending || check.isPending || remove.isPending;
  const result = check.data?.status;

  const change = (next: Edits) => {
    setEdits((current) => ({ ...current, ...next }));
    save.reset();
    check.reset();
  };
  const chooseProvider = (id: string) => {
    const preset = PROVIDERS.find((p) => p.id === id);
    change({ provider: id, baseUrl: preset?.baseUrl ?? '', model: preset?.model ?? '', apiKey: '' });
  };
  const saveAndCheck = () => save.mutate({ baseUrl, model, apiKey: edits.apiKey?.trim() }, {
    onSuccess: () => {
      setEdits({});
      check.mutate();
    },
  });

  return (
    <SettingsSection title={t('title')} description={t('description')}>
      <Box component="form" onSubmit={(event) => { event.preventDefault(); saveAndCheck(); }}>
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <TextField
            select
            size="small"
            label={t('provider')}
            value={provider}
            disabled={isLoading || isError || busy}
            onChange={(event) => chooseProvider(event.target.value)}
            fullWidth
          >
            {PROVIDERS.map((p) => <MenuItem key={p.id} value={p.id}>{p.label}</MenuItem>)}
            <MenuItem value={OTHER}>{t('other')}</MenuItem>
          </TextField>
          {provider === OTHER && (
            <TextField
              size="small"
              type="url"
              label={t('baseUrl')}
              helperText={t('baseUrlHelp')}
              value={edits.baseUrl ?? saved?.baseUrl ?? ''}
              disabled={busy}
              onChange={(event) => change({ baseUrl: event.target.value })}
              fullWidth
            />
          )}
          {provider !== '' && (
            <>
              <TextField
                size="small"
                label={t('model')}
                helperText={t('modelHelp')}
                value={edits.model ?? saved?.model ?? ''}
                disabled={busy}
                onChange={(event) => change({ model: event.target.value })}
                fullWidth
              />
              <TextField
                size="small"
                type="password"
                autoComplete="new-password"
                label={t('apiKey')}
                helperText={keyKept ? t('apiKeyKept') : t('apiKeyHelp')}
                value={edits.apiKey ?? ''}
                disabled={busy}
                onChange={(event) => change({ apiKey: event.target.value })}
                fullWidth
              />
            </>
          )}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
          <Button
            type="submit"
            variant="contained"
            disabled={busy || !baseUrl || !model}
            startIcon={save.isPending || check.isPending ? <CircularProgress size={16} color="inherit" /> : null}
          >
            {t('save')}
          </Button>
          {!!saved?.baseUrl && <Button disabled={busy} onClick={() => setConfirmingDelete(true)}>{t('delete')}</Button>}
        </Stack>
      </Box>
      {!!result && (
        <Typography role="status" variant="body2" color={result === 'OK' ? 'success.main' : 'error.main'} sx={{ mt: 1 }}>
          {t(`check.${result}`)}{check.data?.message ? ` (${check.data.message})` : ''}
        </Typography>
      )}
      {!!isError && <Typography role="alert" variant="body2" color="error.main" sx={{ mt: 1 }}>{t('loadError')}</Typography>}
      {!!save.isError && <Typography role="alert" variant="body2" color="error.main" sx={{ mt: 1 }}>{t('saveError')}</Typography>}
      {!!check.isError && <Typography role="alert" variant="body2" color="error.main" sx={{ mt: 1 }}>{t('checkError')}</Typography>}
      {!!remove.isError && <Typography role="alert" variant="body2" color="error.main" sx={{ mt: 1 }}>{t('deleteError')}</Typography>}
      <ConfirmDialog
        open={confirmingDelete}
        title={t('deleteTitle')}
        message={t('deleteMessage')}
        confirmLabel={t('delete')}
        onConfirm={() => {
          setConfirmingDelete(false);
          remove.mutate(undefined, { onSuccess: () => { setEdits({}); check.reset(); } });
        }}
        onClose={() => setConfirmingDelete(false)}
      />
    </SettingsSection>
  );
}
