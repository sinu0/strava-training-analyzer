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
import { getLocale } from '@/i18n';
import { StatusList, StatusPill, StatusRow } from '@/ui';
import { formatDuration } from '@/utils/formatters';

import type { ReactNode } from 'react';

const GROUPED: Record<string, { icon: ReactNode; labelKey: ProfileMessageKey }> = {
  power: { icon: <BoltIcon />, labelKey: 'records.power' },
  distance: { icon: <StraightenIcon />, labelKey: 'records.distance' },
  elevation: { icon: <LandscapeIcon />, labelKey: 'records.elevation' },
  speed: { icon: <SpeedIcon />, labelKey: 'records.speed' },
  load: { icon: <WhatshotIcon />, labelKey: 'records.tss' },
  time: { icon: <EmojiEventsIcon />, labelKey: 'records.time' },
};

function getGroup(rec: PersonalRecord): string {
  const t = rec.recordType;
  if (t.endsWith('_POWER')) return 'power';
  if (t.startsWith('FASTEST')) return 'speed';
  if (t.startsWith('MOST_ELEVATION')) return 'elevation';
  if (t === 'LONGEST_RIDE') return 'distance';
  if (t.startsWith('HIGHEST')) return 'load';
  return 'time'; // duration, weekly hours, streaks
}

/** The current best of each record type: the API returns every record's history, and a record only ever grows. */
export function currentBests(records: PersonalRecord[]): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  for (const r of records) {
    const held = best.get(r.recordType);
    if (!held || r.recordValue > held.recordValue) best.set(r.recordType, r);
  }
  return [...best.values()];
}

/** "5 h 08 min", "120,9 km", "1269 m": times as a duration, climbing and power in whole units, the rest with at most one decimal. */
export function recordValueText(r: PersonalRecord): string {
  const { unit } = recordLabel(r);
  if (r.recordType === 'LONGEST_DURATION') return formatDuration(r.recordValue * 60, 'text');
  if (r.recordType === 'MOST_WEEKLY_HOURS') return formatDuration(r.recordValue * 3600, 'text');
  return `${r.recordValue.toLocaleString(getLocale(), { maximumFractionDigits: unit === 'm' || unit === 'W' ? 0 : 1 })} ${unit}`;
}

/** Personal records as a divided list (up to three per kind); a row opens the ride that set it. */
export default function PersonalRecordWall() {
  const t = profileMessages.useT();
  const { data: records, isLoading } = usePersonalRecords();

  if (isLoading) return null;
  if (!records || records.length === 0) return null;

  const byGroup = new Map<string, PersonalRecord[]>();
  for (const r of currentBests(records)) {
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
            <Typography variant="h6" component="span" sx={{ ml: 1.5, whiteSpace: 'nowrap' }}>{recordValueText(r)}</Typography>
          </StatusRow>
        ));
      })}
    </StatusList>
  );
}
