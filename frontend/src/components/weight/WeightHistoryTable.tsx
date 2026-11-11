import { Box, Pagination, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';

import { weightMessages } from '@/components/weight/messages';
import { getLocale } from '@/i18n';
import type { WeightRecord } from '@/types/weight';
import { SectionHeader, StatusList, StatusRow, useTokens } from '@/ui';
import { getPolishPaginationAriaLabel } from '@/utils/accessibility';

interface WeightHistoryTableProps {
  history: WeightRecord[];
}

export default function WeightHistoryTable({
  history,
}: WeightHistoryTableProps) {
  const t = weightMessages.useT();
  const tokens = useTokens();
  const [page, setPage] = useState(1);

  const reversedHistory = useMemo(() => [...history].reverse(), [history]);

  if (history.length === 0) {
    return null;
  }

  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(reversedHistory.length / pageSize));
  const pageItems = reversedHistory.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Box component="section" aria-label={t('history.title')}>
      <SectionHeader title={<Box component="span" sx={tokens.type.display}>{t('history.title')}</Box>} />
        <Stack spacing={2}>
          <StatusList ariaLabel={t('history.title')}>
            {pageItems.map((record) => (
              <StatusRow
                key={record.id}
                label={new Date(record.recordedDate).toLocaleDateString(getLocale(), { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                description={record.notes || undefined}
              >
                <Typography variant="h6" component="span" sx={{ whiteSpace: 'nowrap' }}>
                  {Number(record.weightKg).toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg
                </Typography>
              </StatusRow>
            ))}
          </StatusList>
          {pageCount > 1 && (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1.5,
                flexWrap: 'wrap',
              }}
            >
              <Typography variant="caption" sx={{
                color: "text.secondary"
              }}>
                {t('history.page', { page, count: pageCount })}
              </Typography>
              <Pagination
                count={pageCount}
                page={page}
                onChange={(_, nextPage) => setPage(nextPage)}
                size="small"
                color="primary"
                getItemAriaLabel={getPolishPaginationAriaLabel}
              />
            </Box>
          )}
        </Stack>
    </Box>
  );
}
