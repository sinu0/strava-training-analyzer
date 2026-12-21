package pl.strava.analizator.weather.domain;

import java.util.List;

/** A day's score (mean of 06-22 h) and its best 2 h window. */
public record DayScore(int daily, String bestWindowStart, String bestWindowEnd, int bestWindowScore) {

    public static DayScore of(List<HourScore> hours) {
        return of(hours, 0);
    }

    /** {@code fromHour}: today's window cannot start in an hour that is already over. */
    public static DayScore of(List<HourScore> hours, int fromHour) {
        int daily = (int) Math.round(hours.stream()
                .filter(hour -> {
                    int h = Integer.parseInt(hour.hour().split(":")[0]);
                    return h >= 6 && h <= 22;
                })
                .mapToInt(HourScore::score)
                .average()
                .orElse(0));
        String start = null;
        String end = null;
        int best = 0;
        for (int h = Math.max(6, fromHour); h <= 21; h++) {
            if (h + 1 < hours.size()) {
                int window = (hours.get(h).score() + hours.get(h + 1).score()) / 2;
                if (window > best) {
                    best = window;
                    start = hours.get(h).hour();
                    end = String.format("%02d:00", h + 2);
                }
            }
        }
        return new DayScore(daily, start, end, best);
    }
}
