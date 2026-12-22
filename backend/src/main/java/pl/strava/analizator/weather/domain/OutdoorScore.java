package pl.strava.analizator.weather.domain;

import java.util.ArrayList;
import java.util.List;

import pl.strava.analizator.domain.i18n.Lang;

/**
 * How good a given weather is for riding outdoors: 0-100 plus the Polish warnings that explain it.
 * The single implementation behind the live "current" weather and the cached hourly gradient.
 */
public record OutdoorScore(int value, List<String> warnings) {

    public static OutdoorScore of(WeatherObservation observation) {
        double temp = observation.temperature();
        double wind = observation.windSpeed();
        double precip = observation.precipitation();
        int code = observation.weatherCode();
        List<String> warnings = new ArrayList<>();

        double feelsLike = temp;
        if (temp <= 10 && wind > 4.8) { // wind chill
            feelsLike = 13.12 + 0.6215 * temp - 11.37 * Math.pow(wind, 0.16) + 0.3965 * temp * Math.pow(wind, 0.16);
        }

        int tempScore;
        if (feelsLike >= 12 && feelsLike <= 22) {
            tempScore = 30;
        } else if (feelsLike >= 8 && feelsLike < 12) {
            tempScore = 20;
        } else if (feelsLike > 22 && feelsLike <= 28) {
            tempScore = 20;
        } else if (feelsLike >= 3 && feelsLike < 8) {
            tempScore = 10;
            warnings.add(Lang.of("Niska temperatura odczuwalna (", "Feels cold (") + Math.round(feelsLike) + Lang.of("°C) — rozważ trenażer", "°C) — consider the trainer"));
        } else if (feelsLike > 28 && feelsLike <= 35) {
            tempScore = 10;
            warnings.add(Lang.of("Uwaga: upał (", "Heat (") + Math.round(temp) + Lang.of("°C) — ryzyko przegrzania", "°C) — risk of overheating"));
        } else if (feelsLike < 3) {
            tempScore = 0;
            warnings.add(Lang.of("Bardzo zimno (odczuwalne ", "Very cold (feels like ") + Math.round(feelsLike) + Lang.of("°C) — zdecydowanie trenażer", "°C) — ride the trainer"));
        } else {
            tempScore = 0;
            warnings.add(Lang.of("Uwaga: ekstremalny upał (", "Extreme heat (") + Math.round(temp) + "°C)");
        }

        String mm = String.format(Lang.locale(), "%.1f", precip);
        int precipScore;
        if (precip == 0 && code < 51) {
            precipScore = 30;
        } else if (precip == 0) { // the code announces precipitation although none was measured
            precipScore = 20;
            warnings.add(Lang.of("Możliwe opady — ", "Rain or snow possible — ") + WeatherCodes.describe(code));
        } else if (precip <= 0.5) {
            precipScore = 10;
            warnings.add(Lang.of("Mżawka (", "Drizzle (") + mm + Lang.of(" mm) — mokro i nieprzyjemnie", " mm) — wet and unpleasant"));
        } else if (precip <= 2) {
            precipScore = 5;
            warnings.add(Lang.of("Opady deszczu (", "Rain (") + mm + Lang.of(" mm) — śliska nawierzchnia", " mm) — slippery roads"));
        } else {
            precipScore = 0;
            warnings.add(Lang.of("Intensywne opady (", "Heavy rain (") + mm + Lang.of(" mm) — lepiej zostać w domu", " mm) — better stay home"));
        }

        int windScore;
        if (wind <= 10) {
            windScore = 20;
        } else if (wind <= 20) {
            windScore = 12;
            warnings.add(Lang.of("Umiarkowany wiatr (", "Moderate wind (") + Math.round(wind) + " km/h)");
        } else if (wind <= 30) {
            windScore = 5;
            warnings.add(Lang.of("Silny wiatr (", "Strong wind (") + Math.round(wind) + Lang.of(" km/h) — utrudniona jazda", " km/h) — hard riding"));
        } else {
            windScore = 0;
            warnings.add(Lang.of("Bardzo silny wiatr (", "Very strong wind (") + Math.round(wind) + Lang.of(" km/h) — niebezpiecznie!", " km/h) — dangerous!"));
        }

        int codeScore;
        if (code <= 3) {
            codeScore = 20;
        } else if (code <= 48) {
            codeScore = 12;
            if (code >= 45) warnings.add(Lang.of("Mgła — ograniczona widoczność", "Fog — poor visibility"));
        } else if (code <= 55) {
            codeScore = 5;
        } else if (code <= 67) {
            codeScore = 2;
        } else if (code <= 77) {
            codeScore = 0;
            warnings.add(Lang.of("Opady śniegu — trening indoor", "Snow — ride indoors"));
        } else if (code <= 86) {
            codeScore = 2;
        } else {
            codeScore = 0;
            warnings.add(Lang.of("Burza — absolutnie nie wychodź na rower!", "Thunderstorm — do not ride outside!"));
        }

        int total = tempScore + precipScore + windScore + codeScore;
        if (feelsLike < 10 && precip > 0) { // cold and wet is especially miserable
            total -= 10;
        }
        return new OutdoorScore(Math.max(0, Math.min(100, total)), List.copyOf(warnings));
    }
}
