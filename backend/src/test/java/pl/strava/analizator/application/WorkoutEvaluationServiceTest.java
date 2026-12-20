package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.Arrays;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.model.AthleteProfile;

class WorkoutEvaluationServiceTest {

    private final WorkoutEvaluationService service = new WorkoutEvaluationService();

    private static int[] steady(int seconds, int value) {
        int[] stream = new int[seconds];
        Arrays.fill(stream, value);
        return stream;
    }

    private static Activity ride(int[] power, int[] hr) {
        return Activity.builder().id(UUID.randomUUID()).movingTimeSec(3600)
                .powerStream(power).heartrateStream(hr).deviceWatts(power != null).build();
    }

    @Test
    void powerRideWithFtpGetsScoresAndIfFromTheStoredNpAlgorithm() {
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 250).maxHrBpm((short) 190).build();

        ActivityTrainingEffect effect = service.calculateTrainingEffect(ride(steady(3600, 250), steady(3600, 150)), profile, null);

        assertThat(effect.getTrainingScore()).isNotNull();
        assertThat(effect.getRecoveryTimeHours()).isNotNull();
        assertThat(effect.getAnaerobicTe()).isNotNull();
        assertThat(effect.getPrimaryBenefit()).isNotNull();
        assertThat((Double) effect.getDetails().get("if")).isCloseTo(1.0, within(0.001));
    }

    @Test
    void withoutFtpPowerDerivedValuesStayEmptyInsteadOfAssuming200W() {
        AthleteProfile noFtp = AthleteProfile.builder().maxHrBpm((short) 190).build();

        ActivityTrainingEffect effect = service.calculateTrainingEffect(ride(steady(3600, 250), steady(3600, 150)), noFtp, null);

        assertThat(effect.getTrainingScore()).isNull();
        assertThat(effect.getRecoveryTimeHours()).isNull();
        assertThat(effect.getAnaerobicTe()).isNull();
        assertThat(effect.getDetails().get("ftp")).isNull();
        assertThat(effect.getDetails().get("if")).isNull();
        assertThat(effect.getAerobicTe()).isNotNull(); // heart rate still has a real anchor
        assertThat(effect.getPrimaryBenefit()).isNotNull();
    }

    @Test
    void heartRateOnlyRideWithoutHrAnchorsInventsNothing() {
        ActivityTrainingEffect effect = service.calculateTrainingEffect(ride(null, steady(3600, 150)), AthleteProfile.builder().build(), null);

        assertThat(effect.getTrainingScore()).isNull();
        assertThat(effect.getRecoveryTimeHours()).isNull();
        assertThat(effect.getAerobicTe()).isNull();
        assertThat(effect.getPrimaryBenefit()).isNull();
        assertThat(effect.getDataQuality()).isEqualTo("HR_ONLY");
    }

    @Test
    void heartRateOnlyRideWithMaxHrGetsAerobicEffect() {
        AthleteProfile profile = AthleteProfile.builder().maxHrBpm((short) 190).build();

        ActivityTrainingEffect effect = service.calculateTrainingEffect(ride(null, steady(3600, 150)), profile, null);

        assertThat(effect.getAerobicTe()).isNotNull();
        assertThat(effect.getPrimaryBenefit()).isNotNull();
        assertThat(effect.getTrainingScore()).isNull(); // TSS needs power and FTP
    }

    @Test
    void stravaEstimatedAveragePowerIsNotTreatedAsMeasured() {
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 230).lthrBpm((short) 171).build();
        Activity estimated = Activity.builder().id(UUID.randomUUID()).movingTimeSec(3600)
                .avgPowerW((short) 97).deviceWatts(false).heartrateStream(steady(3600, 150)).build();

        ActivityTrainingEffect effect = service.calculateTrainingEffect(estimated, profile, null);

        assertThat(effect.getTrainingScore()).isNull();
        assertThat(effect.getRecoveryTimeHours()).isNull();
        assertThat(effect.getAerobicTe()).isNotNull();
    }

    @Test
    void allZeroPowerGivesNoLoadInsteadOfTss30() {
        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 250).maxHrBpm((short) 190).build();

        ActivityTrainingEffect effect = service.calculateTrainingEffect(ride(steady(3600, 0), steady(3600, 150)), profile, null);

        assertThat(effect.getTrainingScore()).isNull();
        assertThat(effect.getRecoveryTimeHours()).isNull();
        assertThat(effect.getDetails().get("if")).isNull();
        assertThat(effect.getAerobicTe()).isNotNull();
    }

    @Test
    void unknownTsbAndHrvBaselineLeaveRecoveryUnbent() {
        Activity activity = ride(steady(3600, 250), null);
        Integer unknown = service.calculateRecoveryTime(activity, (short) 250, null, null, null);
        Integer neutral = service.calculateRecoveryTime(activity, (short) 250,
                java.math.BigDecimal.valueOf(-5), java.math.BigDecimal.valueOf(90), java.math.BigDecimal.valueOf(100));
        Integer fresh = service.calculateRecoveryTime(activity, (short) 250,
                java.math.BigDecimal.valueOf(5), null, null);

        assertThat(unknown).isEqualTo(neutral);
        assertThat(fresh).isLessThan(unknown);
    }

    @Test
    void oneHzRideZoneTimeGoldenValues() {
        int[] power = new int[3600];
        int[] hr = new int[3600];
        for (int i = 0; i < 3600; i++) {
            power[i] = 120 + (i % 300 < 60 ? 200 : 0) + (i % 11) * 9;
            hr[i] = 110 + (i % 300 < 60 ? 45 : 0) + (i % 5);
        }
        Activity a = ride(power, hr);

        assertThat(service.calculateAnaerobicTe(a, (short) 250)).isEqualByComparingTo("2.8");
        assertThat(service.calculateAerobicTe(a, 170, true)).isEqualByComparingTo("1.3");
        assertThat(service.calculateAerobicTe(a, 190, false)).isEqualByComparingTo("1.6");
    }

    @Test
    void smartRecordingGivesTheSameAnaerobicTeAsOneHz() {
        int[] oneHz = new int[3600];
        for (int i = 0; i < 3600; i++) {
            oneHz[i] = 120 + (i % 300 < 60 ? 200 : 0) + ((i / 3) % 11) * 9; // constant per 3 s block
        }
        int[] power = new int[1200];
        int[] time = new int[1200];
        for (int i = 0; i < 1200; i++) {
            power[i] = oneHz[i * 3];
            time[i] = i * 3;
        }
        Activity smart = Activity.builder().id(UUID.randomUUID()).movingTimeSec(3600)
                .powerStream(power).timeStream(time).deviceWatts(true).build();

        assertThat(service.calculateAnaerobicTe(smart, (short) 250))
                .isEqualByComparingTo(service.calculateAnaerobicTe(ride(oneHz, null), (short) 250));
    }

    @Test
    void variabilityIndexIsUnknownWithoutPower() {
        Activity noPower = Activity.builder().id(UUID.randomUUID()).movingTimeSec(3600).build();
        Activity zeroPower = Activity.builder().id(UUID.randomUUID()).movingTimeSec(3600)
                .powerStream(new int[600]).timeStream(java.util.stream.IntStream.range(0, 600).toArray()).build();

        assertThat(service.estimateVariabilityIndex(noPower)).isNull();
        assertThat(service.estimateVariabilityIndex(zeroPower)).isNull();
    }
}
