import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { achievementText } from '@/features/profile/backendLabels';
import { profileMessages } from '@/features/profile/messages';
import { useAchievements, useEvaluateAchievements } from '@/hooks/useGamification';
import type { Achievement } from '@/types/analytics';
import { formatDate } from '@/utils/formatters';

const BADGE_IMAGE_MAP: Record<string, string> = {
  'weekly-100km': 'badge-100km',
  'weekly-200km': 'badge-century',
  'monthly-1000km': 'badge-1000km',
  'streak-7days': 'badge-consistency',
  'streak-30days': 'badge-endurance',
  'ftp-200': 'badge-power',
  'ftp-250': 'badge-speed-demon',
  'ftp-300': 'badge-first-ride',
  'elevation-1000m': 'badge-climber',
  'elevation-10000m': 'badge-climber',
};

const TYPE_BADGE_FALLBACK: Record<string, string> = {
  DISTANCE: 'badge-100km',
  STREAK: 'badge-consistency',
  FTP: 'badge-power',
  ELEVATION: 'badge-climber',
  CONSISTENCY: 'badge-endurance',
};

function getBadgeSrc(achievement: Achievement): string | null {
  const file = BADGE_IMAGE_MAP[achievement.id] ?? TYPE_BADGE_FALLBACK[achievement.type];
  return file ? `/illustrations/${file}.png` : null;
}

function AchievementBadge({ achievement }: { achievement: Achievement }) {
  const unlocked = achievement.unlocked;
  const badgeSrc = getBadgeSrc(achievement);
  const t = profileMessages.useT();
  const typeLabels: Record<string, string> = {
    DISTANCE: t('achievements.types.DISTANCE'),
    STREAK: t('achievements.types.STREAK'),
    FTP: t('achievements.types.FTP'),
    ELEVATION: t('achievements.types.ELEVATION'),
    CONSISTENCY: t('achievements.types.CONSISTENCY'),
  };

  return (
    <Tooltip
      title={
        <Box>
          <Typography variant="body2">{achievementText(achievement).description}</Typography>
          {!!unlocked && !!achievement.unlockedAt && (
            <Typography variant="caption" sx={{ opacity: 0.7 }}>
              {t('achievements.unlocked', { date: formatDate(achievement.unlockedAt) })}
            </Typography>
          )}
        </Box>
      }
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 0.5,
          p: 1.5,
          transition: 'all 0.2s',
          cursor: 'default',
          textAlign: 'center',
          minWidth: 80,
        }}
        data-testid={`achievement-badge-${achievement.id}`}
        data-unlocked={unlocked}
      >
        {badgeSrc ? (
          <Box
            component="img"
            src={badgeSrc}
            alt={achievementText(achievement).name}
            // locked: only the picture fades, the text keeps its contrast
            sx={{ width: 48, height: 48, objectFit: 'contain', filter: unlocked ? 'none' : 'grayscale(100%)', opacity: unlocked ? 1 : 0.45 }}
            onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.nextElementSibling?.removeAttribute('style');
            }}
          />
        ) : null}
        <Typography
          variant="h3"
          component="span"
          sx={{
            display: badgeSrc ? 'none' : 'block',
            filter: unlocked ? 'none' : 'grayscale(100%)',
            opacity: unlocked ? 1 : 0.45,
          }}>
          {achievement.icon}
        </Typography>
        <Typography
          variant="caption">
          {achievementText(achievement).name}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {typeLabels[achievement.type] ?? achievement.type}
        </Typography>
        {!!unlocked && !!achievement.unlockedAt && (
          <Typography variant="caption" color="text.secondary" noWrap>
            {formatDate(achievement.unlockedAt)}
          </Typography>
        )}
      </Box>
    </Tooltip>
  );
}

export default function AchievementsSection() {
  const { data: achievements, isLoading } = useAchievements();
  const { mutate: evaluate, isPending } = useEvaluateAchievements();
  const t = profileMessages.useT();

  if (isLoading) return <CircularProgress size={24} />;

  return (
    <Box>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          size="small"
          onClick={() => evaluate()}
          disabled={isPending}
        >
          {isPending ? t('achievements.evaluating') : t('achievements.evaluate')}
        </Button>
      </Box>
      <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))' }}>
        {(achievements ?? []).map((a) => <AchievementBadge key={a.id} achievement={a} />)}
      </Box>
    </Box>
  );
}
