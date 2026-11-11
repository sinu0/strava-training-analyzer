package pl.strava.analizator.domain.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PowerTimelineTest {

    @Test
    void holdsEachSampleUntilTheNextOneAndZeroesLongStops() {
        int[] time = {0, 3, 6, 30};
        int[] power = {100, 200, 300, 400};

        int[] oneHz = PowerTimeline.oneHz(time, power);

        assertThat(oneHz).hasSize(31);
        assertThat(oneHz[0]).isEqualTo(100);
        assertThat(oneHz[2]).isEqualTo(100);
        assertThat(oneHz[3]).isEqualTo(200);
        assertThat(oneHz[6]).isEqualTo(300);
        assertThat(oneHz[7]).isZero(); // 24 s gap > 10 s → stopped
        assertThat(oneHz[30]).isEqualTo(400);
    }

    @Test
    void withoutATimeStreamTheSamplesAreAlreadySeconds() {
        int[] power = {150, 160};
        assertThat(PowerTimeline.oneHz(null, power)).containsExactly(150, 160);
        assertThat(PowerTimeline.oneHz(new int[]{0}, power)).containsExactly(150, 160); // mismatched length
    }
}
