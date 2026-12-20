package pl.strava.analizator.weather.application.dto;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeatherGradientDto {

    private String locationName;
    private WeatherDto current;
    private List<GradientDay> days;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GradientDay {
        private String date;
        private int dailyScore;
        private String bestWindowStart;
        private String bestWindowEnd;
        // null when no best window could be determined
        private Integer bestWindowScore;
        // null when the provider gave no value for the day
        private Double tempMin;
        private Double tempMax;
        private Double precipitationSum;
        private Double windSpeedMax;
        private Integer weatherCode;
        private String weatherDescription;
        private List<HourScore> hourlyScores;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class HourScore {
        private String hour;
        private int score;
        private double temperature;
        private double windSpeed;
        private double precipitation;
        private int weatherCode;
        private String sunrise;
        private String sunset;
    }
}
