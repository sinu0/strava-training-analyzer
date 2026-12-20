package pl.strava.analizator.domain.metrics.calculator;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.vo.TimeInZones;

class TimeInZonesCalculatorTest {

    private final TimeInZonesCalculator calculator = new TimeInZonesCalculator();
    private final AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 250).maxHrBpm((short) 190).build();

    @Test
    void supports_trueWithPowerStream() {
        assertThat(calculator.supports(Activity.builder().powerStream(new int[]{200}).build())).isTrue();
    }

    @Test
    void supports_trueWithHrStream() {
        assertThat(calculator.supports(Activity.builder().heartrateStream(new int[]{140}).build())).isTrue();
    }

    @Test
    void supports_falseWithNoStreams() {
        assertThat(calculator.supports(Activity.builder().build())).isFalse();
    }

    @Test
    void powerZonesAreRelativeToFtpNotToTheRidesOwnMaximum() {
        int[] power = new int[600];
        Arrays.fill(power, 250);
        power[300] = 1000; // one sprint must not push the whole ride into Z1/Z2

        TimeInZones result = calculator.calculate(Activity.builder().powerStream(power).build(), profile);

        assertThat(result.getPowerZoneSeconds().get("Z4")).isEqualTo(599);
        assertThat(result.getPowerZoneSeconds().get("Z7")).isEqualTo(1);
    }

    @Test
    void heartRateZonesAreRelativeToMaxHr() {
        int[] hr = new int[100];
        Arrays.fill(hr, 150); // 79 % of 190

        TimeInZones result = calculator.calculate(Activity.builder().heartrateStream(hr).build(), profile);

        assertThat(result.getHrZoneSeconds().get("Z3")).isEqualTo(100);
        assertThat(result.getHrZoneSeconds().values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(100);
    }

    @Test
    void missingFtpOrMaxHrLeavesThatPartEmptyInsteadOfGuessing() {
        Activity activity = Activity.builder().powerStream(new int[]{200, 210}).heartrateStream(new int[]{140, 141}).build();

        TimeInZones result = calculator.calculate(activity, AthleteProfile.builder().build());

        assertThat(result.getPowerZoneSeconds()).isNull();
        assertThat(result.getHrZoneSeconds()).isNull();
    }

    @Test
    void sparseRecordingCountsElapsedSeconds() {
        int[] time = {0, 3, 6, 9};
        int[] power = {250, 250, 250, 250};

        TimeInZones result = calculator.calculate(Activity.builder().timeStream(time).powerStream(power).build(), profile);

        assertThat(result.getPowerZoneSeconds().values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(10); // 3 + 3 + 3 + last sample 1 s
    }

    @Test
    void heartRateZonesPreferLthrWhenSet() {
        int[] hr = new int[100];
        Arrays.fill(hr, 150); // 88 % of LTHR 171 → Coggan HR Z3 (84–94 %)
        AthleteProfile lthrOnly = AthleteProfile.builder().lthrBpm((short) 171).build();

        TimeInZones result = calculator.calculate(Activity.builder().heartrateStream(hr).build(), lthrOnly);

        assertThat(result.getHrZoneSeconds().get("Z3")).isEqualTo(100);
    }
}
