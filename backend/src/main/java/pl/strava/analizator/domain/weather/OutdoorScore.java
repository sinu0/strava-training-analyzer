package pl.strava.analizator.domain.weather;

import java.util.ArrayList;
import java.util.List;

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
            warnings.add("Niska temperatura odczuwalna (" + Math.round(feelsLike) + "°C) — rozważ trenażer");
        } else if (feelsLike > 28 && feelsLike <= 35) {
            tempScore = 10;
            warnings.add("Uwaga: upał (" + Math.round(temp) + "°C) — ryzyko przegrzania");
        } else if (feelsLike < 3) {
            tempScore = 0;
            warnings.add("Bardzo zimno (odczuwalne " + Math.round(feelsLike) + "°C) — zdecydowanie trenażer");
        } else {
            tempScore = 0;
            warnings.add("Uwaga: ekstremalny upał (" + Math.round(temp) + "°C)");
        }

        int precipScore;
        if (precip == 0 && code < 51) {
            precipScore = 30;
        } else if (precip == 0) { // the code announces precipitation although none was measured
            precipScore = 20;
            warnings.add("Możliwe opady — " + WeatherCodes.describe(code));
        } else if (precip <= 0.5) {
            precipScore = 10;
            warnings.add("Mżawka (" + precip + " mm) — mokro i nieprzyjemnie");
        } else if (precip <= 2) {
            precipScore = 5;
            warnings.add("Opady deszczu (" + precip + " mm) — śliska nawierzchnia");
        } else {
            precipScore = 0;
            warnings.add("Intensywne opady (" + precip + " mm) — lepiej zostać w domu");
        }

        int windScore;
        if (wind <= 10) {
            windScore = 20;
        } else if (wind <= 20) {
            windScore = 12;
            warnings.add("Umiarkowany wiatr (" + Math.round(wind) + " km/h)");
        } else if (wind <= 30) {
            windScore = 5;
            warnings.add("Silny wiatr (" + Math.round(wind) + " km/h) — utrudniona jazda");
        } else {
            windScore = 0;
            warnings.add("Bardzo silny wiatr (" + Math.round(wind) + " km/h) — niebezpiecznie!");
        }

        int codeScore;
        if (code <= 3) {
            codeScore = 20;
        } else if (code <= 48) {
            codeScore = 12;
            if (code >= 45) warnings.add("Mgła — ograniczona widoczność");
        } else if (code <= 55) {
            codeScore = 5;
        } else if (code <= 67) {
            codeScore = 2;
        } else if (code <= 77) {
            codeScore = 0;
            warnings.add("Opady śniegu — trening indoor");
        } else if (code <= 86) {
            codeScore = 2;
        } else {
            codeScore = 0;
            warnings.add("Burza — absolutnie nie wychodź na rower!");
        }

        int total = tempScore + precipScore + windScore + codeScore;
        if (feelsLike < 10 && precip > 0) { // cold and wet is especially miserable
            total -= 10;
        }
        return new OutdoorScore(Math.max(0, Math.min(100, total)), List.copyOf(warnings));
    }
}
