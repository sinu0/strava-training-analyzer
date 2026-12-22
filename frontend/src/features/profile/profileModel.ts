import type { FtpProgress, ReadinessData, WeeklySummary } from '@/types/analytics';
import type { AthleteProfile } from '@/types/profile';

import type { ProfileTranslator } from './messages';

/** Thresholds edited in a dialog on this screen; weight is edited in Settings. */
export type EditableThreshold = 'ftp' | 'lthr' | 'hrMax';
export type ThresholdKey = EditableThreshold | 'weight';

export interface ProfileViewModel {
  name: string;
  initials: string;
  strava: { connected: boolean; label: string };
  /** "w aplikacji od 2023"; null without a creation date. */
  since: string | null;
  /** Subtitle: the streak verdict. */
  lead: string;
  /** Consecutive weeks with a ride up to now; the running week does not break it while it is still empty. */
  streak: number;
  hero: Array<{ key: 'wkg' | 'ctl' | 'weekDistance' | 'streak'; label: string; value: string | null; unit?: string }>;
  thresholds: Array<{ key: ThresholdKey; label: string; description: string; value: string | null; current: number | null }>;
}

export interface ProfileModelInput {
  profile?: AthleteProfile | null;
  ftpProgress?: FtpProgress | null;
  /** Weekly summaries, newest first (as `useWeeklySummaries` returns them). */
  weekly: WeeklySummary[];
  readiness?: ReadinessData | null;
  t: ProfileTranslator;
  locale: string;
}

/** Maps the profile hooks onto the display-ready `ProfileViewModel` (pure; `ProfilePage` feeds it). */
export function buildProfileModel({ profile, ftpProgress, weekly, readiness, t, locale }: ProfileModelInput): ProfileViewModel {
  let streak = 0;
  for (const [index, week] of weekly.entries()) {
    if (week.activityCount > 0) streak++;
    else if (index > 0) break;
  }
  const name = profile?.name ?? t('page.defaultName');
  const latestWeek = weekly[0];
  const ftp = profile?.ftpWatts ?? ftpProgress?.currentFtp ?? null;
  const wkg = ftp != null && profile?.weightKg ? (ftp / profile.weightKg).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null;
  const weekKm = latestWeek ? (latestWeek.totalDistanceM / 1000).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null;

  return {
    name,
    initials: name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
    strava: { connected: Boolean(profile?.stravaConnected), label: profile?.stravaConnected ? t('page.stravaConnected') : t('page.stravaDisconnected') },
    since: profile?.createdAt ? t('page.since', { year: new Date(profile.createdAt).getFullYear() }) : null,
    lead: streak > 0 ? t('page.verdictStreak', { count: streak }) : ftp != null && weekly.length ? t('page.verdictBreak') : t('page.verdictEmpty'),
    streak,
    hero: [
      { key: 'wkg', label: t('stats.wkg'), value: wkg, unit: wkg ? 'W/kg' : undefined },
      { key: 'ctl', label: t('stats.ctl'), value: readiness?.ctl != null ? String(Math.round(readiness.ctl)) : null },
      { key: 'weekDistance', label: t('stats.weekDistance'), value: weekKm, unit: weekKm ? 'km' : undefined },
      { key: 'streak', label: t('stats.streak'), value: weekly.length ? String(streak) : null },
    ],
    thresholds: [
      { key: 'ftp', label: t('stats.ftp'), description: ftpProgress?.estimatedFtp != null && ftpProgress.estimatedFtp !== ftp ? t('stats.ftpEstimate', { watts: ftpProgress.estimatedFtp }) : t('stats.ftpDescription'), value: ftp != null ? `${ftp} W` : null, current: ftp },
      { key: 'weight', label: t('stats.weight'), description: t('stats.weightDescription'), value: profile?.weightKg ? `${profile.weightKg} kg` : null, current: profile?.weightKg ?? null },
      { key: 'lthr', label: t('stats.lthr'), description: t('stats.lthrDescription'), value: profile?.lthrBpm != null ? `${profile.lthrBpm} bpm` : null, current: profile?.lthrBpm ?? null },
      { key: 'hrMax', label: t('stats.hrMax'), description: t('stats.hrMaxDescription'), value: profile?.maxHrBpm != null ? `${profile.maxHrBpm} bpm` : null, current: profile?.maxHrBpm ?? null },
    ],
  };
}
