package pl.strava.analizator.weather.application.dto;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import pl.strava.analizator.domain.i18n.Lang;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeatherDto {

    // null when the provider could not be reached: no fabricated numbers, only the warning
    private Double temperature;
    private Double windSpeed;
    private Double precipitation;
    private Integer weatherCode;
    private String weatherDescription;
    private Integer outdoorScore;
    private List<String> warnings;

    public static WeatherDto unavailable() {
        return WeatherDto.builder()
                .weatherDescription(Lang.of("Brak danych pogodowych", "No weather data"))
                .warnings(List.of(Lang.of("Nie udało się pobrać danych pogodowych", "Could not load the weather data")))
                .build();
    }
}
