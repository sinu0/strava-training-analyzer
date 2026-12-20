package pl.strava.analizator.domain.weather;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Golden values captured from the pre-refactor implementation (WeatherService / WeatherCacheScheduler). */
class OutdoorScoreTest {

    private static OutdoorScore score(double temp, double wind, double precip, int code) {
        return OutdoorScore.of(new WeatherObservation(temp, wind, precip, code));
    }

    @Test
    void pinsSelectedPoints() {
        assertThat(score(12, 5, 0, 0).value()).isEqualTo(100);
        assertThat(score(-10, 31, 3, 95).value()).isZero();
        assertThat(score(7, 15, 1, 63).value()).isEqualTo(19);
        assertThat(score(30, 5, 0, 2).value()).isEqualTo(80);
        assertThat(score(40, 0, 0, 0).value()).isEqualTo(70);
        assertThat(score(2, 25, 0.3, 75).value()).isEqualTo(5);
        assertThat(score(9, 12, 0, 53).value()).isEqualTo(47);
    }

    @Test
    void pinsWholeGridAndItsWarnings() {
        double[] temps = {-10, 0, 2.9, 3, 7.9, 8, 11.9, 12, 22, 22.1, 28, 28.1, 35, 36};
        double[] winds = {0, 4.8, 5, 10, 10.1, 20, 30, 31};
        double[] precs = {0, 0.3, 1, 3};
        int[] codes = {0, 2, 45, 53, 63, 75, 81, 95};
        long scoreChecksum = 0;
        long warningChecksum = 0;
        long index = 1;
        for (double t : temps) for (double w : winds) for (double p : precs) for (int c : codes) {
            OutdoorScore result = score(t, w, p, c);
            scoreChecksum += result.value() * index;
            warningChecksum += (long) result.warnings().toString().hashCode() * index;
            index++;
        }
        assertThat(scoreChecksum).isEqualTo(277771024L);
        assertThat(warningChecksum).isEqualTo(64732141812504L);
    }

    @Test
    void explainsAColdWindyWetRideInPolish() {
        OutdoorScore result = score(2, 25, 1, 63);
        assertThat(result.value()).isEqualTo(2);
        assertThat(result.warnings()).containsExactly(
                "Bardzo zimno (odczuwalne -3°C) — zdecydowanie trenażer",
                "Opady deszczu (1.0 mm) — śliska nawierzchnia",
                "Silny wiatr (25 km/h) — utrudniona jazda");
    }
}
