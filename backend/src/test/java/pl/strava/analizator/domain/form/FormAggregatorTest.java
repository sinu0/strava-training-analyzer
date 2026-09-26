package pl.strava.analizator.domain.form;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class FormAggregatorTest {

    private final FormAggregator aggregator = new FormAggregator();
    private static final LocalDate START = LocalDate.of(2025, 4, 1);

    @Test
    void activityIndexIsShrunkWeightedMeanPreferringMeasuredPower() {
        UUID activity = UUID.randomUUID();
        List<EffortResidual> residuals = List.of(
                residual(activity, START, 0.10, 0.04, 5),
                residual(activity, START, 0.10, 0.04, 5));

        ActivityFormScore score = aggregator.aggregate(residuals).activities().get(0);

        // power residual wins (weight 2 each) -> 2*2*0.04 / (4 + 2)
        assertThat(score.formIndex()).isCloseTo(0.16 / 6, within(1e-9));
        assertThat(score.effortCount()).isEqualTo(2);
        assertThat(score.weight()).isCloseTo(4.0, within(1e-9));
    }

    @Test
    void effortsOnSegmentsWithoutHistoryCountHalf() {
        UUID activity = UUID.randomUUID();
        List<EffortResidual> residuals = List.of(residual(activity, START, 0.05, null, 0));

        ActivityFormScore score = aggregator.aggregate(residuals).activities().get(0);

        assertThat(score.weight()).isCloseTo(0.5, within(1e-9));
        assertThat(score.formIndex()).isCloseTo(0.025 / 2.5, within(1e-9));
    }

    @Test
    void effortsWithoutAnyResidualAreIgnored() {
        UUID activity = UUID.randomUUID();
        List<EffortResidual> residuals = List.of(residual(activity, START, null, null, 3));

        ActivityFormScore score = aggregator.aggregate(residuals).activities().get(0);

        assertThat(score.formIndex()).isNull();
        assertThat(score.formClass()).isEqualTo(FormClass.UNKNOWN);
        assertThat(score.effortCount()).isZero();
    }

    @Test
    void firstDaysHaveNoTrendAndStayUnknown() {
        FormScores scores = aggregator.aggregate(steadyHistory(3, 0.0));

        assertThat(scores.days()).hasSize(3);
        assertThat(scores.days()).allSatisfy(day -> assertThat(day.formClass()).isEqualTo(FormClass.UNKNOWN));
        assertThat(scores.days().get(0).trend()).isNull();
    }

    @Test
    void clearlyBetterDayAfterStableHistoryIsGood() {
        List<EffortResidual> residuals = new ArrayList<>(noisyHistory(20));
        UUID goodRide = UUID.randomUUID();
        LocalDate goodDay = START.plusDays(40);
        for (int i = 0; i < 6; i++) {
            residuals.add(residual(goodRide, goodDay, null, 0.08, 5));
        }

        FormScores scores = aggregator.aggregate(residuals);

        DailyFormScore day = scores.days().get(scores.days().size() - 1);
        assertThat(day.date()).isEqualTo(goodDay);
        assertThat(day.formClass()).isEqualTo(FormClass.GOOD);
        assertThat(day.zScore()).isGreaterThan(1.0);
        ActivityFormScore activity = scores.activities().stream()
                .filter(score -> score.activityId().equals(goodRide)).findFirst().orElseThrow();
        assertThat(activity.formClass()).isEqualTo(FormClass.GOOD);
        assertThat(activity.deviation()).isPositive();
    }

    @Test
    void clearlyWorseDayAfterStableHistoryIsBad() {
        List<EffortResidual> residuals = new ArrayList<>(noisyHistory(20));
        UUID badRide = UUID.randomUUID();
        for (int i = 0; i < 6; i++) {
            residuals.add(residual(badRide, START.plusDays(40), null, -0.08, 5));
        }

        FormScores scores = aggregator.aggregate(residuals);

        assertThat(scores.days().get(scores.days().size() - 1).formClass()).isEqualTo(FormClass.BAD);
    }

    @Test
    void trendUsesOnlyPriorDays() {
        List<EffortResidual> residuals = new ArrayList<>(steadyHistory(10, 0.02));
        residuals.add(residual(UUID.randomUUID(), START.plusDays(30), null, 0.50, 5));

        FormScores scores = aggregator.aggregate(residuals);

        DailyFormScore last = scores.days().get(scores.days().size() - 1);
        // the outlier day does not pull its own trend
        assertThat(last.trend()).isCloseTo(scores.days().get(0).formIndex(), within(1e-9));
    }

    @Test
    void severalRidesOnOneDayMakeOneDailyScore() {
        UUID morning = UUID.randomUUID();
        UUID evening = UUID.randomUUID();
        List<EffortResidual> residuals = List.of(
                residual(morning, START, null, 0.04, 5),
                residual(evening, START, 0.02, null, 5));

        FormScores scores = aggregator.aggregate(residuals);

        assertThat(scores.activities()).hasSize(2);
        assertThat(scores.days()).hasSize(1);
        assertThat(scores.days().get(0).activityCount()).isEqualTo(2);
        assertThat(scores.days().get(0).effortCount()).isEqualTo(2);
    }

    @Test
    void measuredPowerInARideOverridesSpeedResiduals() {
        UUID activity = UUID.randomUUID();
        List<EffortResidual> residuals = List.of(
                residual(activity, START, 0.30, null, 5),
                residual(activity, START, null, 0.02, 5),
                residual(activity, START, null, 0.02, 5));

        ActivityFormScore score = aggregator.aggregate(residuals).activities().get(0);

        // the drafted +30% speed effort is ignored once the ride has power
        assertThat(score.formIndex()).isCloseTo(4 * 0.02 / 6, within(1e-9));
        assertThat(score.effortCount()).isEqualTo(2);
    }

    @Test
    void speedOnlyRideConfidenceIsCapped() {
        UUID activity = UUID.randomUUID();
        List<EffortResidual> residuals = new ArrayList<>();
        for (int i = 0; i < 40; i++) {
            residuals.add(residual(activity, START, 0.01, null, 5));
        }

        ActivityFormScore score = aggregator.aggregate(residuals).activities().get(0);

        assertThat(score.confidence()).isLessThanOrEqualTo(FormAggregator.SPEED_ONLY_MAX_CONFIDENCE);
    }

    @Test
    void suspectPowerAndShortEffortsWeighLess() {
        UUID activity = UUID.randomUUID();
        List<EffortResidual> residuals = List.of(
                new EffortResidual(UUID.randomUUID(), activity, START, null, 0.05, 5, 30, 0.5),
                new EffortResidual(UUID.randomUUID(), activity, START, null, 0.05, 5, 600, 1.0));

        ActivityFormScore score = aggregator.aggregate(residuals).activities().get(0);

        double shortWeight = FormAggregator.POWER_WEIGHT * 0.5 * FormAggregator.durationWeight(30);
        double longWeight = FormAggregator.POWER_WEIGHT * FormAggregator.durationWeight(600);
        assertThat(FormAggregator.durationWeight(30)).isLessThan(0.7);
        assertThat(score.weight()).isCloseTo(shortWeight + longWeight, within(1e-9));
    }

    @Test
    void longBreakResetsTheNorm() {
        List<EffortResidual> residuals = new ArrayList<>(steadyHistory(10, 0.02));
        LocalDate back = START.plusDays(18 + FormAggregator.BREAK_DAYS + 5);
        residuals.add(residual(UUID.randomUUID(), back, null, -0.10, 5));

        FormScores scores = aggregator.aggregate(residuals);

        DailyFormScore afterBreak = scores.days().get(scores.days().size() - 1);
        assertThat(afterBreak.afterBreak()).isTrue();
        assertThat(afterBreak.trend()).isNull();
        assertThat(afterBreak.formClass()).isEqualTo(FormClass.UNKNOWN);
    }

    @Test
    void smallDeviationsBelowSmallestWorthwhileChangeStayNormal() {
        List<EffortResidual> residuals = new ArrayList<>(noisyHistory(20));
        UUID ride = UUID.randomUUID();
        // clearly above the tiny history spread (z > 1) but inside the ride's own measurement noise
        residuals.add(residual(ride, START.plusDays(40), null, 0.20, 5));
        residuals.add(residual(ride, START.plusDays(40), null, -0.16, 5));

        FormScores scores = aggregator.aggregate(residuals);

        assertThat(scores.days().get(scores.days().size() - 1).formClass()).isEqualTo(FormClass.NORMAL);
    }

    @Test
    void classificationIsCentredOnTheUsualDeviation() {
        // typical days sit slightly above the norm, with rare big drops: typical days must stay NORMAL
        List<EffortResidual> residuals = new ArrayList<>();
        for (int day = 0; day < 40; day++) {
            UUID ride = UUID.randomUUID();
            double value = day % 4 == 3 ? -0.03 : 0.01;
            for (int i = 0; i < 4; i++) {
                residuals.add(residual(ride, START.plusDays(day * 2L), null, value, 5));
            }
        }

        FormScores scores = aggregator.aggregate(residuals);

        long good = scores.days().stream().filter(day -> day.formClass() == FormClass.GOOD).count();
        long bad = scores.days().stream().filter(day -> day.formClass() == FormClass.BAD).count();
        assertThat(good).isLessThanOrEqualTo(2);
        assertThat(bad).isGreaterThan(good);
    }

    private static List<EffortResidual> steadyHistory(int days, double value) {
        List<EffortResidual> residuals = new ArrayList<>();
        for (int day = 0; day < days; day++) {
            UUID ride = UUID.randomUUID();
            for (int i = 0; i < 4; i++) {
                residuals.add(residual(ride, START.plusDays(day * 2L), null, value, 5));
            }
        }
        return residuals;
    }

    private static List<EffortResidual> noisyHistory(int days) {
        List<EffortResidual> residuals = new ArrayList<>();
        for (int day = 0; day < days; day++) {
            UUID ride = UUID.randomUUID();
            double value = day % 2 == 0 ? 0.01 : -0.01;
            for (int i = 0; i < 4; i++) {
                residuals.add(residual(ride, START.plusDays(day * 2L), null, value, 5));
            }
        }
        return residuals;
    }

    private static EffortResidual residual(UUID activityId, LocalDate date, Double speed, Double power, int priorCount) {
        return new EffortResidual(UUID.randomUUID(), activityId, date, speed, power, priorCount);
    }
}
