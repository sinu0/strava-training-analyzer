package pl.strava.analizator.weather.domain;

import java.time.LocalDate;
import java.util.List;

/** One cached forecast day of a location. */
public record CachedDay(LocalDate date, int dailyScore, String bestWindowStart, String bestWindowEnd,
                        Integer bestWindowScore, Double tempMin, Double tempMax, Double precipitationSum,
                        Double windSpeedMax, Integer weatherCode, List<HourScore> hours) {}
