import BoltIcon from '@mui/icons-material/BoltOutlined';
import EmojiEventsIcon from '@mui/icons-material/EmojiEventsOutlined';
import LandscapeIcon from '@mui/icons-material/LandscapeOutlined';
import SpeedIcon from '@mui/icons-material/SpeedOutlined';
import StraightenIcon from '@mui/icons-material/StraightenOutlined';
import WhatshotIcon from '@mui/icons-material/WhatshotOutlined';
import { Typography } from '@mui/material';

import { recordLabel } from '@/features/profile/backendLabels';
import { profileMessages, type ProfileMessageKey } from '@/features/profile/messages';
import { usePersonalRecords, type PersonalRecord } from '@/hooks/usePersonalRecords';
import { StatusList, StatusPill, StatusRow } from '@/ui';

import type { ReactNode } from 'react';

const GROUPED: Record<string, { icon: ReactNode; labelKey: ProfileMessageKey }> = {
  BEST: { icon: <BoltIcon />, labelKey: 'records.power' },
  LONGEST: { icon: <StraightenIcon />, labelKey: 'records.distance' },
  MOST: { icon: <LandscapeIcon />, labelKey: 'records.elevation' },
  FASTEST: { icon: <SpeedIcon />, labelKey: 'records.speed' },
  HIGHEST: { icon: <WhatshotIcon />, labelKey: 'records.tss' },
};

function getGroup(rec: PersonalRecord): string {
  const t = rec.recordType;
  if (t.startsWith('BEST')) return 'BEST';
  if (t.startsWith('LONGEST')) return 'LONGEST';
  if (t.startsWith('MOST')) return 'MOST';
  if (t.startsWith('FASTEST')) return 'FASTEST';
  return 'HIGHEST';
}

/** Personal records as a divided list (up to three per kind); a row opens the ride that set it. */
export default function PersonalRecordWall() {
  const t = profileMessages.useT();
  const { data: records, isLoading } = usePersonalRecords();

  if (isLoading) return null;
  if (!records || records.length === 0) return null;

  const byGroup = new Map<string, PersonalRecord[]>();
  for (const r of records) {
    const g = getGroup(r);
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(r);
  }

  return (
    <StatusList ariaLabel={t('widgets.records')}>
      {[...byGroup.entries()].flatMap(([group, items]) => {
        const grouped = GROUPED[group];
        const groupLabel = grouped ? t(grouped.labelKey) : group;
        return items.slice(0, 3).map(r => (
          <StatusRow
            key={r.id}
            icon={grouped?.icon ?? <EmojiEventsIcon />}
            label={recordLabel(r).label}
            description={groupLabel}
            to={r.activityId ? `/activities/${r.activityId}` : undefined}
          >
            {r.improvementPercent != null && r.improvementPercent > 0 ? (
              <StatusPill size="sm" variant="outline" tone="success" label={`+${r.improvementPercent.toFixed(0)}%`} />
            ) : null}
            <Typography variant="h6" component="span" sx={{ ml: 1.5, whiteSpace: 'nowrap' }}>{r.recordValue} {recordLabel(r).unit}</Typography>
          </StatusRow>
        ));
      })}
    </StatusList>
  );
}
