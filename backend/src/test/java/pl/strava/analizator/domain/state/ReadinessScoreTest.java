package pl.strava.analizator.domain.state;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ReadinessScoreTest {
    // golden values pinned from the three former copies (Analytics, TrainingPlan, DailyMetrics)
    @Test
    void goldenValues() {
        assertThat(ReadinessScore.raw(40, 40, -40)).isEqualTo(20.0);
        assertThat(ReadinessScore.raw(40, 40, 0)).isEqualTo(80.0);
        assertThat(ReadinessScore.raw(0, 0, 0)).isEqualTo(60.0);
        assertThat(ReadinessScore.raw(80, 80, 15)).isEqualTo(85.0);
        assertThat(ReadinessScore.raw(80, 80, 30)).isEqualTo(85.0);
        assertThat(ReadinessScore.raw(40, 60, -10)).isEqualTo(50.0); // atl > 1.3*ctl: penalty 10
        assertThat(ReadinessScore.raw(80, 200, -120)).isEqualTo(10.0); // penalty capped at 15
        assertThat(ReadinessScore.raw(40, 52, 0)).isEqualTo(80.0); // atl == 1.3*ctl: no penalty
    }

    @Test
    void roundsHalfUpOnlyInRoundedVariant() {
        assertThat(ReadinessScore.raw(41, 41, -5)).isEqualTo(70.5);
        assertThat(ReadinessScore.rounded(41, 41, -5)).isEqualTo(71);
    }
}
