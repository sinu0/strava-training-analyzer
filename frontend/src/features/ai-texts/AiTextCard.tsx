import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useEffect } from 'react';

import { Panel } from '@/ui';

import { aiTextsMessages } from './messages';
import { useAiText, type AiTextSubject } from './useAiText';

export interface AiTextCardProps {
  subject: AiTextSubject;
  /** Write a missing text without asking; otherwise a button does it. */
  auto: boolean;
}

/** The AI text about today or a ride; renders nothing when the texts are switched off or there is no data. */
export default function AiTextCard({ subject, auto }: AiTextCardProps) {
  const t = aiTextsMessages.useT();
  const { text, write } = useAiText(subject);
  const missing = Boolean(text?.available) && !text?.summary;
  const { mutate, isPending, isError } = write;

  useEffect(() => {
    if (auto && missing && !isPending && !isError) mutate();
  }, [auto, missing, isPending, isError, mutate]);

  if (!text?.available) return null;
  const kind = subject === 'today' ? 'today' : 'ride';
  return (
    <Panel title={t(`${kind}.title`)} description={t(`${kind}.description`)} icon={<AutoAwesomeOutlinedIcon />}>
      {text.summary ? (
        <>
          <Typography variant="body1">{text.summary}</Typography>
          <Box component="ul" sx={{ mt: 1.5, mb: 0, pl: 2.5 }}>
            {(text.points ?? []).map((point) => <Typography key={point} component="li" variant="body2" sx={{ mb: 0.75 }}>{point}</Typography>)}
          </Box>
          <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 1.5 }}>{t('author')}</Typography>
        </>
      ) : (
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          {isError ? <Typography role="alert" variant="body2">{t('failed')}</Typography> : null}
          {isPending || (auto && !isError)
            ? <Typography role="status" variant="body2">{t('writing')}</Typography>
            : <Button variant="outlined" onClick={() => mutate()}>{isError ? t('retry') : t('write')}</Button>}
        </Stack>
      )}
    </Panel>
  );
}
