import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { Box, Button, Collapse, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { segmentComponentsMessages } from '@/features/segments/components/messages';
import SegmentRouteMap from '@/features/segments/components/SegmentRouteMap';
import { useActivitySegments } from '@/hooks/useSegments';
import { getLocale } from '@/i18n';
import { EmptyState, ErrorState, LoadingState, Panel, StatusItem, StatusList, useTokens } from '@/ui';

import SegmentRankTrophy from './SegmentRankTrophy';


interface ActivitySegmentsPanelProps { activityId: string }

function duration(seconds?: number | null) {
  if (seconds == null) return '—';
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}:${String(seconds % 60).padStart(2, '0')}` : `${seconds} s`;
}

export default function ActivitySegmentsPanel({ activityId }: ActivitySegmentsPanelProps) {
  const t = segmentComponentsMessages.useT();
  const query = useActivitySegments(activityId);
  const navigate = useNavigate();
  const tokens = useTokens();
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [previewed, setPreviewed] = useState<string | null>(null);
  if (query.isLoading) return <LoadingState message={t('activityPanel.loading')} />;
  if (query.isError) return <ErrorState message={t('activityPanel.loadError')} onRetry={() => void query.refetch()} />;
  const data = query.data;
  if (!data || data.efforts.length === 0) {
    return <EmptyState title={t('activityPanel.emptyTitle')} description={data?.availability === 'PENDING'
      ? t('activityPanel.emptyPending')
      : t('activityPanel.emptyUnavailable')} />;
  }
  const openEffort = (effortId: string) => {
    const effort = data.efforts.find(item => item.id === effortId);
    if (effort) navigate(`/segments/${effort.segmentId}?effort=${effort.id}&fromActivity=${activityId}`);
  };
  return (
    <Stack spacing={2}>
      {!data.personalBestConfirmed && <Typography color="text.secondary" variant="body2">{t('activityPanel.partialPbChip')}</Typography>}
      <Panel sx={{ p: 0, overflow: 'hidden' }}>
        <SegmentRouteMap
          routes={[
            ...(data.routePolyline ? [{ id: 'activity-route', label: t('activityPanel.fullRouteLabel'), polyline: data.routePolyline, color: tokens.map.context, weight: 4, interactive: false }] : []),
            ...data.efforts.map(item => ({ id: item.id, label: item.segmentName, polyline: item.routePolyline })),
          ]}
          highlightedId={highlighted}
          onOpen={id => openEffort(String(id))}
          ariaLabel={t('activityPanel.mapAriaLabel')}
        />
      </Panel>
      <StatusList ordered ariaLabel={t('activityPanel.mapAriaLabel')}>
        {data.efforts.map((effort, index) => (
          <StatusItem
            key={effort.id}
            highlighted={highlighted === effort.id}
            onMouseEnter={() => setHighlighted(effort.id)}
            onMouseLeave={() => setHighlighted(null)}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 1, sm: 2 }} sx={{ alignItems: { sm: 'center' } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography color="text.secondary" variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{index + 1}.</Typography>
                  <Typography variant="subtitle1" component="p">{effort.segmentName}</Typography>
                  <SegmentRankTrophy rank={effort.personalRank} />
                </Stack>
                <Typography color="text.secondary" variant="body2">
                  {[
                    effort.personalRank ? t('activityPanel.rankPosition', { rank: effort.personalRank }) : t('activityPanel.rankUnknown'),
                    effort.averagePowerW != null ? `${effort.averagePowerW} W` : null,
                    effort.averageHeartrate != null ? `${effort.averageHeartrate} bpm` : null,
                    effort.averageSpeedMs != null ? `${(effort.averageSpeedMs * 3.6).toLocaleString(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km/h` : null,
                    effort.averageCadence != null ? `${effort.averageCadence} rpm` : null,
                  ].filter(Boolean).join(' · ')}
                  {effort.differenceToBestSec != null ? t('activityPanel.differenceToBest', { seconds: effort.differenceToBestSec }) : ''}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="h6" component="span" sx={{ minWidth: 56, fontVariantNumeric: 'tabular-nums' }}>{duration(effort.elapsedTimeSec)}</Typography>
                <Button
                  aria-label={previewed === effort.id ? t('activityPanel.hidePreview', { name: effort.segmentName }) : t('activityPanel.showPreview', { name: effort.segmentName })}
                  aria-expanded={previewed === effort.id}
                  aria-controls={`segment-preview-${effort.id}`}
                  endIcon={<ExpandMoreRoundedIcon sx={{ transform: previewed === effort.id ? 'rotate(180deg)' : 'none', transition: 'transform 160ms' }} />}
                  onClick={() => setPreviewed(current => current === effort.id ? null : effort.id)}
                >{t('activityPanel.previewButton')}</Button>
                <Button aria-label={t('activityPanel.openSegment', { name: effort.segmentName })} endIcon={<ArrowForwardRoundedIcon />} onClick={() => openEffort(effort.id)}>{t('activityPanel.analyzeButton')}</Button>
              </Stack>
            </Stack>
            <Collapse in={previewed === effort.id} unmountOnExit>
              <Box id={`segment-preview-${effort.id}`} sx={{ pt: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('activityPanel.previewTitle')}</Typography>
                <SegmentRouteMap
                  routes={[{ id: effort.id, label: effort.segmentName, polyline: effort.routePolyline }]}
                  onOpen={() => openEffort(effort.id)}
                  height={220}
                  ariaLabel={t('activityPanel.previewMapAriaLabel', { name: effort.segmentName })}
                />
              </Box>
            </Collapse>
          </StatusItem>
        ))}
      </StatusList>
    </Stack>
  );
}
