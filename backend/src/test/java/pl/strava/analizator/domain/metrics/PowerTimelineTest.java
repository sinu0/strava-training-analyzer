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

    @Test
    void movingKeepsCoastingAsZeroButDropsStopsAndGaps() {
        int[] time = {0, 1, 2, 3, 4, 30};
        int[] power = {200, 0, 0, 0, 150, 300};
        double[] speed = {8, 9, 0.5, 0, 0.3, 8}; // coast at speed, stand, push off from standstill, gap
        assertThat(PowerTimeline.movingOneHz(time, power, speed)).containsExactly(200, 0, 150, 300);
        assertThat(PowerTimeline.movingOneHz(time, power, null)).containsExactly(200, 0, 0, 0, 150, 300); // gap only
        assertThat(PowerTimeline.movingOneHz(null, power, speed)).containsExactly(200, 0, 150, 300);
    }
}
