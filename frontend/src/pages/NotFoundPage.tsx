import { Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import { useI18n } from '@/i18n';
import { Page, Panel } from '@/ui';

/** Calm 404 for any unknown route: illustration, display title, description and the way back to Today. */
export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <Page maxWidth={720}>
      <Panel variant="hero" sx={{ mt: { xs: 2, md: 6 } }}>
        <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', py: { xs: 3, md: 5 }, px: 2 }}>
          <Box component="img" src="/illustrations/error-404.png" alt="" sx={{ width: 180, height: 180, objectFit: 'contain' }} />
          <Typography variant="eyebrow" component="p">404</Typography>
          <Typography variant="display" component="h1">{t('common.notFoundTitle')}</Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 440 }}>{t('common.notFoundDescription')}</Typography>
          <Button variant="contained" component={RouterLink} to="/" sx={{ mt: 1 }}>{t('common.backToDashboard')}</Button>
        </Stack>
      </Panel>
    </Page>
  );
}
