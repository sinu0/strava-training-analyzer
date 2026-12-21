import TextDecreaseRoundedIcon from '@mui/icons-material/TextDecreaseRounded';
import TextIncreaseRoundedIcon from '@mui/icons-material/TextIncreaseRounded';
import { Alert, Box, Button, CircularProgress, Stack } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import apiClient from '@/api/client';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { ApiShape, Schemas } from '@/types/schema';
import { ReaderArticle, RoundAction, type ReaderBlock } from '@/ui';

import { cockpitMessages } from '../messages';

type ReaderArticleDto = ApiShape<Schemas['ReaderArticleDto']>;
type FailureCode = 'INVALID_URL' | 'BLOCKED_ADDRESS' | 'FETCH_FAILED' | 'NOT_HTML' | 'TOO_LARGE' | 'NOTHING_READABLE';
const CODES: FailureCode[] = ['INVALID_URL', 'BLOCKED_ADDRESS', 'FETCH_FAILED', 'NOT_HTML', 'TOO_LARGE', 'NOTHING_READABLE'];
const SCALE = { min: 1, max: 2.2, step: 0.15, initial: 1.3 } as const;

function failureCode(error: unknown): FailureCode {
  const code: unknown = isAxiosError(error) ? (error.response?.data as { code?: unknown } | undefined)?.code : null;
  return CODES.find((c) => c === code) ?? 'FETCH_FAILED';
}

/** Reader mode for a page: the backend turns it into plain text (`GET /api/v2/reader`), shown large; works where the page refuses a frame. */
export default function ReaderView({ url, onShowPage }: { url: string; onShowPage(): void }) {
  const t = cockpitMessages.useT();
  const [scale, setScale] = useLocalStorage<number>('workout-reader-scale', SCALE.initial);
  const article = useQuery({
    queryKey: ['reader', url],
    queryFn: async ({ signal }) => (await apiClient.get<ReaderArticleDto>('/v2/reader', { params: { url }, signal })).data,
    retry: false,
    staleTime: Infinity,
  });
  const resize = (delta: number) => setScale((s) => Math.min(SCALE.max, Math.max(SCALE.min, Math.round((s + delta) * 100) / 100)));

  if (article.isPending) {
    return <Box sx={{ flex: 1, display: 'grid', placeItems: 'center' }}><CircularProgress aria-label={t('media.readerLoading')} /></Box>;
  }
  if (article.isError) {
    return (
      <Alert severity="warning" sx={{ m: 1.5 }} action={<Button color="inherit" size="small" onClick={onShowPage}>{t('media.showPage')}</Button>}>
        {t(`media.readerFailed.${failureCode(article.error)}`)}
      </Alert>
    );
  }
  const { title = '', siteName, blocks = [] } = article.data;
  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', position: 'relative' }}>
      <Stack direction="row" spacing={1} sx={{ position: 'sticky', top: 0, zIndex: 1, justifyContent: 'flex-end', px: 1.5, pt: 1 }}>
        <RoundAction aria-label={t('media.textSmaller')} variant="bubble" size="sm" icon={<TextDecreaseRoundedIcon />} disabled={scale <= SCALE.min} onClick={() => resize(-SCALE.step)} />
        <RoundAction aria-label={t('media.textLarger')} variant="bubble" size="sm" icon={<TextIncreaseRoundedIcon />} disabled={scale >= SCALE.max} onClick={() => resize(SCALE.step)} />
      </Stack>
      <ReaderArticle title={title} siteName={siteName} blocks={blocks as ReaderBlock[]} scale={scale} />
    </Box>
  );
}
