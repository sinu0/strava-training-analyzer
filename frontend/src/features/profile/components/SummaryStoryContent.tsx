import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WhatshotIcon from '@mui/icons-material/Whatshot';

import { profileMessages } from '@/features/profile/messages';
import { getLocale } from '@/i18n';
import type { WeeklySummary, ReadinessData } from '@/types/analytics';
import { StorySlide } from '@/ui';
import { formatDistance, formatDuration } from '@/utils/formatters';


interface Props {
  slideIndex: number;
  weeklySummaries: WeeklySummary[];
  readiness: ReadinessData | undefined;
  streak: number;
}

function formatWeekRange(weekStart: string): string {
  const parts = weekStart.split('-').map(Number);
  const y = parts[0] ?? 2000;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 6);
  const fmt = (date: Date) => date.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });
  return `${fmt(start)} – ${fmt(end)}`;
}

function Slide1({ week }: { week: WeeklySummary | undefined }) {
  const t = profileMessages.useT();
  return (
    <StorySlide
      gradient={0}
      icon={<DirectionsBikeIcon />}
      eyebrow={t('story.yourWeek')}
      caption={week ? formatWeekRange(week.weekStart) : undefined}
      value={week ? formatDistance(week.totalDistanceM) : '—'}
      stats={[
        { label: t('story.time'), value: week ? formatDuration(week.totalTimeSec, 'text') : '—' },
        { label: t('story.elevation'), value: week ? `${Math.round(week.totalElevationM)} m` : '—' },
        { label: t('story.activities'), value: week?.activityCount ?? '—' },
      ]}
    />
  );
}

function Slide2({ week, readiness }: { week: WeeklySummary | undefined; readiness: ReadinessData | undefined }) {
  const t = profileMessages.useT();
  return (
    <StorySlide
      gradient={1}
      icon={<TrendingUpIcon />}
      eyebrow={t('story.effort')}
      value={week?.totalTss != null ? Math.round(week.totalTss) : undefined}
      valueCaption={week ? t('story.weekTss') : undefined}
      stats={readiness ? [
        { label: 'CTL', value: readiness.ctl == null ? '—' : Math.round(readiness.ctl) },
        { label: 'ATL', value: readiness.atl == null ? '—' : Math.round(readiness.atl) },
        { label: 'TSB', value: readiness.tsb == null ? '—' : Math.round(readiness.tsb) },
        { label: t('story.readiness'), value: readiness.score == null ? '—' : `${readiness.score}%` },
      ] : undefined}
    />
  );
}

function Slide3({ weeklySummaries }: { weeklySummaries: WeeklySummary[] }) {
  const t = profileMessages.useT();
  const best = weeklySummaries.filter((week) => week.totalTss != null).sort((a, b) => b.totalTss! - a.totalTss!)[0];
  return (
    <StorySlide
      gradient={2}
      icon={<EmojiEventsIcon />}
      eyebrow={t('story.bestAchievement')}
      caption={best ? formatWeekRange(best.weekStart) : undefined}
      stats={best ? [
        { label: t('story.distance'), value: formatDistance(best.totalDistanceM) },
        { label: 'TSS', value: Math.round(best.totalTss!) },
        { label: t('story.activities'), value: best.activityCount },
      ] : undefined}
    />
  );
}

function Slide4({ streak }: { streak: number }) {
  const t = profileMessages.useT();
  const msg =
    streak >= 4
      ? t('story.streakGreat')
      : streak >= 2
        ? t('story.streakGood')
        : t('story.streakStart');
  return (
    <StorySlide
      gradient={3}
      icon={<WhatshotIcon />}
      highlightIcon
      eyebrow={t('story.keepItUp')}
      value={t('story.weeks', { count: streak })}
      valueCaption={t('story.inARow')}
      note={msg}
    />
  );
}

export default function SummaryStoryContent({ slideIndex, weeklySummaries, readiness, streak }: Props) {
  const latestWeek = weeklySummaries[0];
  if (slideIndex === 1) return <Slide2 week={latestWeek} readiness={readiness} />;
  if (slideIndex === 2) return <Slide3 weeklySummaries={weeklySummaries} />;
  if (slideIndex === 3) return <Slide4 streak={streak} />;
  return <Slide1 week={latestWeek} />;
}
