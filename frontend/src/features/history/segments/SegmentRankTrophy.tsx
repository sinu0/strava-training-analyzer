import { segmentComponentsMessages } from '@/features/segments/components/messages';
import { RankTrophy } from '@/ui';


const PODIUM = { 1: 'gold', 2: 'silver', 3: 'bronze' } as const;

/** `RankTrophy` with the segment components' podium label. */
export default function SegmentRankTrophy({ rank }: { rank?: number | null }) {
  const t = segmentComponentsMessages.useT();
  if (rank !== 1 && rank !== 2 && rank !== 3) return null;
  return <RankTrophy rank={rank} label={t('trophy.label', { name: t(`trophy.${PODIUM[rank]}`), rank })} />;
}
