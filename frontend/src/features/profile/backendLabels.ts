import { localized } from '@/i18n';

// The backend names records and achievements in Polish only; their type / id are stable keys,
// so the UI names them in the active language and keeps the backend text as the fallback.

interface RecordLabel { label: string; unit: string }

const RECORDS = localized<Record<string, RecordLabel>>({
  pl: {
    BEST_5S_POWER: { label: 'Moc 5 s', unit: 'W' },
    BEST_1MIN_POWER: { label: 'Moc 1 min', unit: 'W' },
    BEST_5MIN_POWER: { label: 'Moc 5 min', unit: 'W' },
    BEST_20MIN_POWER: { label: 'Moc 20 min', unit: 'W' },
    LONGEST_RIDE: { label: 'Najdłuższa jazda', unit: 'km' },
    MOST_ELEVATION_SINGLE: { label: 'Najwięcej przewyższenia', unit: 'm' },
    MOST_ELEVATION_WEEK: { label: 'Przewyższenie w tygodniu', unit: 'm' },
    FASTEST_AVG_SPEED: { label: 'Najszybsza średnia', unit: 'km/h' },
    FASTEST_40KM: { label: 'Najszybsze 40 km', unit: 'km/h' },
    LONGEST_DURATION: { label: 'Najdłuższy czas', unit: 'min' },
    MOST_WEEKLY_HOURS: { label: 'Najwięcej godzin w tygodniu', unit: 'h' },
    LONGEST_STREAK_DAYS: { label: 'Seria dni na rowerze', unit: 'dni' },
    LONGEST_STREAK_WEEKS: { label: 'Seria tygodni na rowerze', unit: 'tyg.' },
    HIGHEST_TSS_SESSION: { label: 'Najwyższy TSS', unit: 'TSS' },
  },
  en: {
    BEST_5S_POWER: { label: '5 s power', unit: 'W' },
    BEST_1MIN_POWER: { label: '1 min power', unit: 'W' },
    BEST_5MIN_POWER: { label: '5 min power', unit: 'W' },
    BEST_20MIN_POWER: { label: '20 min power', unit: 'W' },
    LONGEST_RIDE: { label: 'Longest ride', unit: 'km' },
    MOST_ELEVATION_SINGLE: { label: 'Most climbing', unit: 'm' },
    MOST_ELEVATION_WEEK: { label: 'Climbing in a week', unit: 'm' },
    FASTEST_AVG_SPEED: { label: 'Fastest average', unit: 'km/h' },
    FASTEST_40KM: { label: 'Fastest 40 km', unit: 'km/h' },
    LONGEST_DURATION: { label: 'Longest time', unit: 'min' },
    MOST_WEEKLY_HOURS: { label: 'Most hours in a week', unit: 'h' },
    LONGEST_STREAK_DAYS: { label: 'Riding day streak', unit: 'days' },
    LONGEST_STREAK_WEEKS: { label: 'Riding week streak', unit: 'wk' },
    HIGHEST_TSS_SESSION: { label: 'Highest TSS', unit: 'TSS' },
  },
});

interface AchievementText { name: string; description: string }

const ACHIEVEMENTS = localized<Record<string, AchievementText>>({
  pl: {
    'weekly-100km': { name: 'Setka w tygodniu', description: 'Przejedź 100 km w jednym tygodniu' },
    'weekly-200km': { name: 'Dubeltówka', description: 'Przejedź 200 km w jednym tygodniu' },
    'monthly-1000km': { name: 'Tysiąc w miesiącu', description: 'Przejedź 1000 km w ciągu 4 tygodni' },
    'streak-7days': { name: 'Tygodniowy wojownik', description: '7 kolejnych dni z aktywnością' },
    'streak-30days': { name: 'Mistrz regularności', description: '4 kolejne tygodnie z aktywnością' },
    'ftp-200': { name: 'FTP 200 W', description: 'Osiągnij FTP na poziomie 200 W' },
    'ftp-250': { name: 'FTP 250 W', description: 'Osiągnij FTP na poziomie 250 W' },
    'ftp-300': { name: 'FTP 300 W', description: 'Osiągnij FTP na poziomie 300 W' },
    'elevation-1000m': { name: 'Góral', description: 'Tydzień ze średnio 1000 m przewyższenia na jazdę' },
    'elevation-10000m': { name: 'Zdobywca szczytów', description: 'Łącznie 10 000 m przewyższenia' },
  },
  en: {
    'weekly-100km': { name: 'Weekly century', description: 'Ride 100 km in one week' },
    'weekly-200km': { name: 'Double century', description: 'Ride 200 km in one week' },
    'monthly-1000km': { name: 'Thousand a month', description: 'Ride 1000 km within 4 weeks' },
    'streak-7days': { name: 'Week warrior', description: '7 days in a row with an activity' },
    'streak-30days': { name: 'Consistency master', description: '4 weeks in a row with an activity' },
    'ftp-200': { name: 'FTP 200 W', description: 'Reach an FTP of 200 W' },
    'ftp-250': { name: 'FTP 250 W', description: 'Reach an FTP of 250 W' },
    'ftp-300': { name: 'FTP 300 W', description: 'Reach an FTP of 300 W' },
    'elevation-1000m': { name: 'Climber', description: 'A week averaging 1000 m of climbing per ride' },
    'elevation-10000m': { name: 'Peak bagger', description: '10,000 m of climbing in total' },
  },
});

export function recordLabel(record: { recordType: string; label?: string | null; unit?: string | null }): RecordLabel {
  return RECORDS[record.recordType] ?? { label: record.label ?? record.recordType, unit: record.unit ?? '' };
}

export function achievementText(achievement: { id: string; name: string; description?: string | null }): AchievementText {
  return ACHIEVEMENTS[achievement.id] ?? { name: achievement.name, description: achievement.description ?? '' };
}
