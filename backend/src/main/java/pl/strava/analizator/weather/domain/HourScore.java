package pl.strava.analizator.weather.domain;

import java.time.LocalTime;

/** One scored hour of a day ({@code hour} is "HH:00"); sun times are filled in when known. */
public record HourScore(String hour, int score, double temperature, double windSpeed, double precipitation,
                        int weatherCode, String sunrise, String sunset) {

    public static HourScore of(int hourOfDay, WeatherObservation observation) {
        return new HourScore(String.format("%02d:00", hourOfDay), OutdoorScore.of(observation).value(),
                observation.temperature(), observation.windSpeed(), observation.precipitation(),
                observation.weatherCode(), null, null);
    }

    public HourScore withSunTimes(SunTimes sun) {
        return new HourScore(hour, score, temperature, windSpeed, precipitation, weatherCode,
                sunrise != null ? sunrise : format(sun.sunrise()), sunset != null ? sunset : format(sun.sunset()));
    }

    private static String format(LocalTime time) {
        return String.format("%02d:%02d", time.getHour(), time.getMinute());
    }
}
