package pl.strava.analizator.weather.domain;

import pl.strava.analizator.domain.i18n.Lang;

/** Polish descriptions of WMO weather codes as returned by Open-Meteo. */
public final class WeatherCodes {

    private WeatherCodes() {}

    public static String describe(int code) {
        return switch (code) {
            case 0 -> Lang.of("Bezchmurnie", "Clear");
            case 1 -> Lang.of("Przeważnie bezchmurnie", "Mostly clear");
            case 2 -> Lang.of("Częściowe zachmurzenie", "Partly cloudy");
            case 3 -> Lang.of("Pochmurno", "Overcast");
            case 45, 48 -> Lang.of("Mgła", "Fog");
            case 51, 53, 55 -> Lang.of("Mżawka", "Drizzle");
            case 61, 63, 65 -> Lang.of("Deszcz", "Rain");
            case 66, 67 -> Lang.of("Marznący deszcz", "Freezing rain");
            case 71, 73, 75 -> Lang.of("Śnieg", "Snow");
            case 77 -> Lang.of("Krupa śnieżna", "Snow grains");
            case 80, 81, 82 -> Lang.of("Przelotne opady", "Showers");
            case 85, 86 -> Lang.of("Przelotne opady śniegu", "Snow showers");
            case 95 -> Lang.of("Burza", "Thunderstorm");
            case 96, 99 -> Lang.of("Burza z gradem", "Thunderstorm with hail");
            default -> Lang.of("Nieznane warunki", "Unknown conditions");
        };
    }
}
