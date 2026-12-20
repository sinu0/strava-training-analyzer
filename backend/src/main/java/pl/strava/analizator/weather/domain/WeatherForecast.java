package pl.strava.analizator.weather.domain;

import java.util.ArrayList;
import java.util.List;

/** Hourly observations (24 per day, consecutive from the first day) and one summary per day. */
public record WeatherForecast(List<WeatherObservation> hourly, List<DailySummary> days) {

    /** Scored hours of the day at {@code dayIndex}; fewer than 24 when the provider returned less. */
    public List<HourScore> scoredHours(int dayIndex) {
        List<HourScore> hours = new ArrayList<>();
        for (int hour = 0; hour < 24 && dayIndex * 24 + hour < hourly.size(); hour++) {
            hours.add(HourScore.of(hour, hourly.get(dayIndex * 24 + hour)));
        }
        return hours;
    }
}
