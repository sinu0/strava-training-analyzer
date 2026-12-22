package pl.strava.analizator.domain.state;

import pl.strava.analizator.domain.i18n.Lang;

/** Maps readiness score and load state to the recommended day type (labels are user-facing Polish). */
public final class DayTypeClassifier {
    private DayTypeClassifier() {
    }

    public record DayType(String type, String label) {
    }

    public static DayType classify(int score, double tsb, double ctl, double atl) {
        double atlCtlRatio = ctl > 0 ? atl / ctl : 0;
        if (score < 20 || tsb < -30 || atlCtlRatio >= 1.45) {
            return new DayType("OFF", Lang.of("Wolne", "Day off"));
        }
        if (score < 35 || tsb < -20 || atlCtlRatio >= 1.35) {
            return new DayType("RECOVERY", Lang.of("Regeneracja", "Recovery"));
        }
        if (score < 55 || tsb < -5) {
            return new DayType("ENDURANCE", Lang.of("Tlen", "Endurance"));
        }
        if (score < 70 || tsb < 5) {
            return new DayType("TEMPO", Lang.of("Tempo", "Tempo"));
        }
        if (score < 85 || tsb < 12) {
            return new DayType("THRESHOLD", Lang.of("Próg", "Threshold"));
        }
        return new DayType("HIGH_INTENSITY", Lang.of("Mocny bodziec", "Hard session"));
    }
}
