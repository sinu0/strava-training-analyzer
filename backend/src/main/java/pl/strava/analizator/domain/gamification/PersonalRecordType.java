package pl.strava.analizator.domain.gamification;

/** Record kinds with the API's default label and unit (the frontend translates by type). */
public enum PersonalRecordType {
    BEST_5S_POWER("5s Power", "W"),
    BEST_1MIN_POWER("1min Power", "W"),
    BEST_5MIN_POWER("5min Power", "W"),
    BEST_20MIN_POWER("20min Power", "W"),
    LONGEST_RIDE("Najdłuższa jazda", "km"),
    MOST_ELEVATION_SINGLE("Najwięcej przewyższenia", "m"),
    MOST_ELEVATION_WEEK("Przewyższenie w tygodniu", "m"),
    FASTEST_AVG_SPEED("Najszybsza średnia", "km/h"),
    FASTEST_40KM("Najszybsze 40km", "km/h"),
    LONGEST_DURATION("Najdłuższy czas", "min"),
    MOST_WEEKLY_HOURS("Najwięcej godzin/tydz.", "h"),
    LONGEST_STREAK_DAYS("Seria dni", "dni"),
    LONGEST_STREAK_WEEKS("Seria tygodni", "tyg."),
    HIGHEST_TSS_SESSION("Najwyższy TSS", "TSS");

    private final String label;
    private final String unit;

    PersonalRecordType(String label, String unit) {
        this.label = label;
        this.unit = unit;
    }

    public String label() {
        return label;
    }

    public String unit() {
        return unit;
    }
}
