package pl.strava.analizator.weather.domain;

/** Polish descriptions of WMO weather codes as returned by Open-Meteo. */
public final class WeatherCodes {

    private WeatherCodes() {}

    public static String describe(int code) {
        return switch (code) {
            case 0 -> "Bezchmurnie";
            case 1 -> "Przeważnie bezchmurnie";
            case 2 -> "Częściowe zachmurzenie";
            case 3 -> "Pochmurno";
            case 45, 48 -> "Mgła";
            case 51, 53, 55 -> "Mżawka";
            case 61, 63, 65 -> "Deszcz";
            case 66, 67 -> "Marznący deszcz";
            case 71, 73, 75 -> "Śnieg";
            case 77 -> "Krupa śnieżna";
            case 80, 81, 82 -> "Przelotne opady";
            case 85, 86 -> "Przelotne opady śniegu";
            case 95 -> "Burza";
            case 96, 99 -> "Burza z gradem";
            default -> "Nieznane warunki";
        };
    }
}
