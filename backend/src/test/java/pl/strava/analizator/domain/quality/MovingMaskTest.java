package pl.strava.analizator.domain.quality;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;

import org.junit.jupiter.api.Test;

class MovingMaskTest {

    @Test
    void samplesAboveMinimumSpeedAreMoving() {
        MovingMask mask = MovingMask.of(seconds(5), new double[] {0.5, 2, 2, 0.2, 3}, null, null);

        assertThat(mask.isMoving(0)).isFalse();
        assertThat(mask.isMoving(1)).isTrue();
        assertThat(mask.isMoving(3)).isFalse();
        assertThat(mask.isMoving(4)).isTrue();
    }

    @Test
    void withoutSpeedPedallingWithPowerCountsAsMoving() {
        MovingMask mask = MovingMask.of(seconds(3), null, new int[] {0, 200, 180}, new int[] {0, 85, 0});

        assertThat(mask.isMoving(0)).isFalse();
        assertThat(mask.isMoving(1)).isTrue();
        assertThat(mask.isMoving(2)).isFalse();
    }

    @Test
    void firstSecondsAfterStartAndAfterEveryStopAreNotUsable() {
        int[] time = seconds(400);
        double[] velocity = new double[400];
        Arrays.fill(velocity, 8.0);
        for (int i = 200; i < 230; i++) {
            velocity[i] = 0; // traffic light
        }

        MovingMask mask = MovingMask.of(time, velocity, null, null);

        assertThat(mask.isUsable(10)).isFalse();
        assertThat(mask.isUsable(MovingMask.RESUME_EXCLUSION_SEC + 1)).isTrue();
        assertThat(mask.isUsable(215)).isFalse();
        assertThat(mask.isUsable(230 + 30)).isFalse();
        assertThat(mask.isUsable(230 + MovingMask.RESUME_EXCLUSION_SEC)).isTrue();
        assertThat(mask.breakCount()).isEqualTo(1);
    }

    @Test
    void recordingGapIsABreak() {
        int[] time = new int[200];
        for (int i = 0; i < 200; i++) {
            time[i] = i < 100 ? i : i + 60; // auto-pause for a minute
        }
        double[] velocity = new double[200];
        Arrays.fill(velocity, 8.0);

        MovingMask mask = MovingMask.of(time, velocity, null, null);

        assertThat(mask.isUsable(99)).isTrue();
        assertThat(mask.isUsable(100)).isFalse();
        assertThat(mask.isBreakStart(100)).isTrue();
        assertThat(mask.breakCount()).isEqualTo(1);
    }

    @Test
    void movingSecondsIgnoreStops() {
        double[] velocity = {3, 3, 0, 0, 3};

        assertThat(MovingMask.of(seconds(5), velocity, null, null).movingSeconds()).isEqualTo(3);
    }

    static int[] seconds(int count) {
        int[] time = new int[count];
        for (int i = 0; i < count; i++) {
            time[i] = i;
        }
        return time;
    }
}
