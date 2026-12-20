package pl.strava.analizator.domain.state;

/** Maps readiness score and load state to the recommended day type (labels are user-facing Polish). */
public final class DayTypeClassifier {
    private DayTypeClassifier() {
    }

    public record DayType(String type, String label, String focus) {
    }

    public static DayType classify(int score, double tsb, double ctl, double atl) {
        double atlCtlRatio = ctl > 0 ? atl / ctl : 0;
        if (score < 20 || tsb < -30 || atlCtlRatio >= 1.45) {
            return new DayType("OFF", "Wolne",
                    "Priorytetem jest odpoczynek albo bardzo lekka mobilność.");
        }
        if (score < 35 || tsb < -20 || atlCtlRatio >= 1.35) {
            return new DayType("RECOVERY", "Regeneracja",
                    "Najlepszy będzie bardzo lekki trening regeneracyjny albo krótka spokojna jazda.");
        }
        if (score < 55 || tsb < -5) {
            return new DayType("ENDURANCE", "Tlen",
                    "Najlepszy będzie spokojny trening tlenowy z kontrolą obciążenia.");
        }
        if (score < 70 || tsb < 5) {
            return new DayType("TEMPO", "Tempo",
                    "Dzień pasuje do stabilnego tempa bez wchodzenia w pełną jakość.");
        }
        if (score < 85 || tsb < 12) {
            return new DayType("THRESHOLD", "Próg",
                    "To dobre okno na solidny bodziec progowy lub sweet spot.");
        }
        return new DayType("HIGH_INTENSITY", "Mocny bodziec",
                "Jesteś świeży — to dobry moment na interwały, mocny akcent albo test.");
    }
}
