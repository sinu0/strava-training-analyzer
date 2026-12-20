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
}
