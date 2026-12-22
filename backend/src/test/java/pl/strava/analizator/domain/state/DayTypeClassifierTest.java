package pl.strava.analizator.domain.state;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.i18n.Lang;

class DayTypeClassifierTest {
    private static String type(int score, double tsb, double ctl, double atl) {
        return DayTypeClassifier.classify(score, tsb, ctl, atl).type();
    }

    @Test
    void goldenBoundaries() {
        assertThat(type(19, 0, 40, 40)).isEqualTo("OFF");
        assertThat(type(50, -31, 40, 40)).isEqualTo("OFF");
        assertThat(type(60, 0, 40, 58)).isEqualTo("OFF"); // ratio 1.45
        assertThat(type(60, 0, 40, 54)).isEqualTo("RECOVERY"); // ratio 1.35
        assertThat(type(34, 0, 40, 40)).isEqualTo("RECOVERY");
        assertThat(type(60, -21, 40, 40)).isEqualTo("RECOVERY");
        assertThat(type(54, 0, 40, 40)).isEqualTo("ENDURANCE");
        assertThat(type(60, -6, 40, 40)).isEqualTo("ENDURANCE");
        assertThat(type(60, 0, 40, 40)).isEqualTo("TEMPO");
        assertThat(type(90, 4, 40, 40)).isEqualTo("TEMPO");
        assertThat(type(75, 5, 40, 40)).isEqualTo("THRESHOLD");
        assertThat(type(90, 11, 40, 40)).isEqualTo("THRESHOLD");
        assertThat(type(85, 12, 40, 40)).isEqualTo("HIGH_INTENSITY");
        assertThat(type(10, 40, 0, 100)).isEqualTo("OFF"); // ctl 0: ratio ignored, score decides
        assertThat(type(60, 0, 0, 100)).isEqualTo("TEMPO");
    }

    @Test
    void labelsFollowTheRequestLanguage() {
        assertThat(DayTypeClassifier.classify(90, 20, 80, 70).label()).isEqualTo("Mocny bodziec");
        Lang.use("en");
        try {
            assertThat(DayTypeClassifier.classify(90, 20, 80, 70).label()).isEqualTo("Hard session");
        } finally {
            Lang.clear();
        }
    }
}
