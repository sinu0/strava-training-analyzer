package pl.strava.analizator.domain.metrics;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.vo.Lap;

class LapMetricsServiceTest {

    private final LapMetricsService service = new LapMetricsService();

    private static int[] varying(int n) {
        int[] p = new int[n];
        for (int i = 0; i < n; i++) p[i] = 150 + (i % 60 < 20 ? 200 : 0) + (i % 7) * 5;
        return p;
    }

    private static Lap lap(int from, int to) {
        return Lap.builder().lapIndex(0).startIndex(from).endIndex(to).avgPowerW((short) 200).build();
    }

    @Test
    void oneHzLapNpIsPinned() {
        Activity a = Activity.builder().powerStream(varying(600)).laps(List.of(lap(0, 300), lap(300, 600), lap(10, 25))).build();

        List<Lap> laps = service.enrichLaps(a, (short) 250);

        assertThat(laps.get(0).getNormalizedPowerW()).isEqualTo((short) 244);
        assertThat(laps.get(1).getNormalizedPowerW()).isEqualTo((short) 244);
        assertThat(laps.get(2).getNormalizedPowerW()).isEqualTo((short) 298); // shorter than 30 s: plain average
    }

    @Test
    void lapNpFollowsTheTimeStreamWhenSamplingIsNotOneHz() {
        // 3 s smart recording: 200 samples = 600 s. A per-sample window would span 90 s instead of 30 s.
        int[] power = varying(200);
        int[] time = new int[200];
        for (int i = 0; i < 200; i++) time[i] = i * 3;
        Activity timed = Activity.builder().powerStream(power).timeStream(time).laps(List.of(lap(0, 200))).build();
        int[] oneHz = PowerTimeline.oneHz(time, power);
        double expected = new pl.strava.analizator.domain.metrics.calculator.NormalizedPowerCalculator()
                .calculate(Activity.builder().powerStream(oneHz).build(), null);

        Short np = service.enrichLaps(timed, (short) 250).get(0).getNormalizedPowerW();

        assertThat(np).isEqualTo((short) Math.round(expected));
    }
}
