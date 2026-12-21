package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.metrics.calculator.CtlAtlTsbCalculator;
import pl.strava.analizator.domain.vo.BestEfforts;
import pl.strava.analizator.domain.metrics.calculator.TrainingMonotonyCalculator;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.DailyMetric;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;

@ExtendWith(MockitoExtension.class)
class DailyMetricsServiceTest {

    private static final Clock CLOCK = Clock.fixed(
            Instant.parse("2026-09-09T10:00:00Z"), ZoneOffset.UTC);

    @Mock private ActivityReadRepository activityReadRepository;
    @Mock private ActivityMetricRepository activityMetricRepository;
    @Mock private AthleteProfileRepository athleteProfileRepository;
    @Mock private DailyMetricRepository dailyMetricRepository;

    private DailyMetricsService service;

    @BeforeEach
    void setUp() {
        service = new DailyMetricsService(CLOCK,
                activityReadRepository,
                activityMetricRepository,
                athleteProfileRepository,
                dailyMetricRepository,
                new CtlAtlTsbCalculator(),
                new TrainingMonotonyCalculator());
    }

    @Test
    void recalculateAll_savesDerivedDailyMetrics() {
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = ActivityCoreView.builder().deviceWatts(true)
                .id(activityId)
                .startedAt(OffsetDateTime.of(2024, 6, 1, 8, 0, 0, 0, ZoneOffset.UTC))
                .build();

        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(75)));
        when(athleteProfileRepository.findFirst())
                .thenReturn(Optional.of(AthleteProfile.builder().ftpWatts((short) 280).build()));

        service.recalculateAll();

        assertThat(rebuilt(LocalDate.of(2024, 6, 1), "daily_tss")).contains(75.0);
        assertThat(rebuilt(LocalDate.of(2024, 6, 1), "ctl")).isPresent();
    }

    @Test
    void recalculateAll_replacesTheDerivedRowsAndKeepsTheFtpLogAndSessionLoad() {
        // a day that became incomplete is skipped by the rebuild; its old tsb must not survive
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = ActivityCoreView.builder().deviceWatts(true).id(activityId)
                .startedAt(OffsetDateTime.of(2024, 6, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(75)));

        service.recalculateAll();

        ArgumentCaptor<Collection<String>> names = ArgumentCaptor.captor();
        verify(dailyMetricRepository).replaceAll(names.capture(), any());
        assertThat(names.getValue())
                .contains("daily_tss", "ctl", "atl", "tsb", "readiness", "training_monotony", "training_load_coverage")
                .contains(MetricNames.ESTIMATED_FTP)
                .doesNotContain(MetricNames.FTP, "srpe_load");
    }

    @Test
    void recalculateAll_keepsTheStoredRowsWhenTheCalculationFails() {
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(powerRide(UUID.randomUUID(), TODAY)));
        when(activityMetricRepository.findPowerCurves(any())).thenThrow(new IllegalStateException("db down"));

        assertThatThrownBy(() -> service.recalculateAll()).hasMessage("db down");

        verifyNoInteractions(dailyMetricRepository);
    }

    private static final LocalDate TODAY = LocalDate.of(2026, 9, 9);

    private ActivityCoreView powerRide(UUID id, LocalDate date) {
        return ActivityCoreView.builder().deviceWatts(true).id(id).movingTimeSec(3600)
                .startedAt(date.atTime(8, 0).atOffset(ZoneOffset.UTC)).build();
    }

    private Optional<MetricResult> rebuiltResult(LocalDate date, String name) {
        ArgumentCaptor<List<DailyMetric>> rows = ArgumentCaptor.captor();
        verify(dailyMetricRepository).replaceAll(any(), rows.capture());
        return rows.getValue().stream()
                .filter(row -> row.date().equals(date) && row.result().getMetricName().equals(name))
                .map(DailyMetric::result).findFirst();
    }

    private Optional<Double> rebuilt(LocalDate date, String name) {
        return rebuiltResult(date, name).map(result -> result.getNumericValue().doubleValue());
    }

    private void verifyFtpLogged(double watts) {
        verify(dailyMetricRepository).save(eq(TODAY), argThat(metric -> MetricNames.FTP.equals(metric.getMetricName())
                && metric.getNumericValue().doubleValue() == watts));
    }

    /** DECISIONS "FTP over time": the FTP series is the profile FTP; a power-curve estimate never replaces it. */
    @Test
    void recalculateAll_savesProfileFtpAsSeriesAndEstimateSeparately_whenEstimateIsHigher() {
        UUID activityId = UUID.randomUUID();
        when(athleteProfileRepository.findFirst())
                .thenReturn(Optional.of(AthleteProfile.builder().ftpWatts((short) 200).build()));
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(powerRide(activityId, TODAY.minusDays(8))));
        // 20-min best 300 W → estimate 300 × 0.87 = 261 W
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(activityId,
                BestEfforts.fromJson(Map.of("efforts", Map.of("1200", 300.0)))));

        service.recalculateAll();

        verifyFtpLogged(200);
        assertThat(rebuilt(TODAY, MetricNames.ESTIMATED_FTP)).hasValueSatisfying(v -> assertThat(v).isEqualTo(261.0, org.assertj.core.data.Offset.offset(0.5)));
    }

    @Test
    void recalculateAll_savesProfileFtp_whenEstimateIsLower() {
        UUID activityId = UUID.randomUUID();
        when(athleteProfileRepository.findFirst())
                .thenReturn(Optional.of(AthleteProfile.builder().ftpWatts((short) 320).build()));
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(powerRide(activityId, TODAY.minusDays(8))));
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(activityId,
                BestEfforts.fromJson(Map.of("efforts", Map.of("1200", 300.0)))));

        service.recalculateAll();

        verifyFtpLogged(320);
    }

    @Test
    void recalculateAll_withoutProfileFtp_savesNoFtpSeriesButKeepsTheEstimate() {
        UUID activityId = UUID.randomUUID();
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.empty());
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(powerRide(activityId, TODAY.minusDays(8))));
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(activityId,
                BestEfforts.fromJson(Map.of("efforts", Map.of("1200", 300.0)))));

        service.recalculateAll();

        verify(dailyMetricRepository, never()).save(any(), any());
        assertThat(rebuilt(TODAY, MetricNames.ESTIMATED_FTP)).isPresent();
    }

    @Test
    void recalculateAll_estimatesFtpOnlyFromTheLast90Days() {
        UUID activityId = UUID.randomUUID();
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.empty());
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(powerRide(activityId, TODAY.minusDays(91))));
        lenient().when(activityMetricRepository.findPowerCurves(any())).thenAnswer(invocation ->
                ((java.util.Collection<?>) invocation.getArgument(0)).contains(activityId)
                        ? Map.of(activityId, BestEfforts.fromJson(Map.of("efforts", Map.of("1200", 300.0))))
                        : Map.of());

        service.recalculateAll();

        assertThat(rebuilt(TODAY, MetricNames.ESTIMATED_FTP)).isEmpty();
    }

    @Test
    void recalculateAll_npEstimateForTodayUsesProfileFtp_notThePowerCurveEstimate() {
        UUID activityId = UUID.randomUUID();
        when(athleteProfileRepository.findFirst())
                .thenReturn(Optional.of(AthleteProfile.builder().ftpWatts((short) 300).build()));
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(powerRide(activityId, TODAY)));
        // 20-min best 400 W → estimate 348 W; must not be used for TSS
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(activityId,
                BestEfforts.fromJson(Map.of("efforts", Map.of("1200", 400.0)))));
        lenient().when(activityMetricRepository.findNumericValues(List.of(activityId), "normalized_power"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(270)));

        service.recalculateAll();

        // 1 h at IF 270/300 = 0.9 → TSS 81
        assertThat(rebuilt(TODAY, "daily_tss")).contains(81.0);
    }

    @Test
    void recalculateAll_withoutProfileFtp_leavesTodayUnknownInsteadOfUsingTheEstimate() {
        UUID activityId = UUID.randomUUID();
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.empty());
        when(activityReadRepository.findCoresBetween(any(), any()))
                .thenReturn(List.of(powerRide(activityId, TODAY)));
        when(activityMetricRepository.findPowerCurves(any())).thenReturn(Map.of(activityId,
                BestEfforts.fromJson(Map.of("efforts", Map.of("1200", 400.0)))));
        lenient().when(activityMetricRepository.findNumericValues(List.of(activityId), "normalized_power"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(270)));

        service.recalculateAll();

        assertThat(rebuilt(TODAY, "daily_tss")).isEmpty();
    }

    @Test
    void recalculateAll_doesNotApplyTodaysFtpToHistoricalMissingTss() {
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = ActivityCoreView.builder().deviceWatts(true)
                .id(activityId)
                .movingTimeSec(3600)
                .startedAt(OffsetDateTime.of(2024, 6, 1, 8, 0, 0, 0, ZoneOffset.UTC))
                .build();

        AthleteProfile profile = AthleteProfile.builder().ftpWatts((short) 300).build();
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(activity));

        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of());
        when(activityMetricRepository.findNumericValues(List.of(activityId), "hr_training_stress_score"))
                .thenReturn(Map.of());
        lenient().when(activityMetricRepository.findNumericValues(List.of(activityId), "normalized_power"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(270)));

        service.recalculateAll();

        LocalDate unknownDay = LocalDate.of(2024, 6, 1);
        assertThat(rebuilt(unknownDay, "training_load_coverage")).contains(0.0);
        assertThat(rebuilt(unknownDay, "daily_tss")).isEmpty();
        // the unknown day itself gets no CTL/ATL/TSB (later days do, after the warm-up)
        assertThat(rebuilt(unknownDay, "ctl")).isEmpty();
        // the undated profile FTP is written for today only, never back-dated
        verify(dailyMetricRepository, never()).save(eq(unknownDay), any());
    }

    @Test
    void recalculateAll_doesNotAggregatePowerMetricsFromUnverifiedActivity() {
        UUID activityId = UUID.randomUUID();
        LocalDate date = LocalDate.now();
        ActivityCoreView activity = ActivityCoreView.builder().id(activityId)
                .startedAt(date.atStartOfDay().atOffset(ZoneOffset.UTC)).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(activity));
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.empty());
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of());
        when(activityMetricRepository.findNumericValues(List.of(activityId), "hr_training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(40)));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "normalized_power"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(210)));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "efficiency_factor"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(1.4)));

        service.recalculateAll();

        assertThat(rebuilt(date, "normalized_power")).isEmpty();
        assertThat(rebuilt(date, "efficiency_factor")).isEmpty();
    }

    @Test
    void recalculateAll_restartsPmcAfterAnOldUnknownDayInsteadOfDroppingItForever() {
        // one ride without any TSS in 2023 used to leave every later day without CTL/ATL/TSB
        UUID unknownId = UUID.randomUUID();
        UUID knownId = UUID.randomUUID();
        ActivityCoreView unknown = ActivityCoreView.builder().id(unknownId)
                .startedAt(OffsetDateTime.of(2023, 6, 21, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        ActivityCoreView known = ActivityCoreView.builder().deviceWatts(true).id(knownId)
                .startedAt(OffsetDateTime.of(2026, 9, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        List<UUID> ids = List.of(unknownId, knownId);
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(unknown, known));
        when(activityMetricRepository.findNumericValues(ids, "training_stress_score"))
                .thenReturn(Map.of(knownId, BigDecimal.valueOf(80)));

        service.recalculateAll();

        // a full chain since 2023-06-22: today has values
        assertThat(rebuilt(LocalDate.of(2026, 9, 9), "ctl")).hasValueSatisfying(value -> assertThat(value).isPositive());
        // the warm-up right after the unknown day stays empty: CTL there would be biased by the unknown seed
        assertThat(rebuilt(LocalDate.of(2023, 7, 1), "ctl")).isEmpty();
    }

    @Test
    void recalculateAll_keepsPmcBeforeAnUnknownDayAndPublishesAfterTheWarmUp() {
        UUID beforeId = UUID.randomUUID();
        UUID unknownId = UUID.randomUUID();
        UUID afterId = UUID.randomUUID();
        ActivityCoreView before = ActivityCoreView.builder().deviceWatts(true).id(beforeId)
                .startedAt(OffsetDateTime.of(2023, 6, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        ActivityCoreView unknown = ActivityCoreView.builder().id(unknownId)
                .startedAt(OffsetDateTime.of(2023, 6, 21, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        ActivityCoreView after = ActivityCoreView.builder().deviceWatts(true).id(afterId)
                .startedAt(OffsetDateTime.of(2026, 9, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        List<UUID> ids = List.of(beforeId, unknownId, afterId);
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(before, unknown, after));
        when(activityMetricRepository.findNumericValues(ids, "training_stress_score"))
                .thenReturn(Map.of(beforeId, BigDecimal.valueOf(80), afterId, BigDecimal.valueOf(80)));

        service.recalculateAll();

        // the segment before the unknown day keeps its values
        assertThat(rebuilt(LocalDate.of(2023, 6, 10), "ctl")).hasValueSatisfying(value -> assertThat(value).isPositive());
        // warm-up: 84 days after the unknown day stay empty, the 85th is published
        assertThat(rebuilt(LocalDate.of(2023, 9, 13), "ctl")).isEmpty();
        assertThat(rebuilt(LocalDate.of(2023, 9, 14), "ctl")).isPresent();
    }

    @Test
    void recalculateAll_aWalkWithoutHeartRateDoesNotRestartThePmc() {
        UUID knownId = UUID.randomUUID();
        UUID walkId = UUID.randomUUID();
        ActivityCoreView known = ActivityCoreView.builder().deviceWatts(true).id(knownId).sportType("cycling")
                .startedAt(OffsetDateTime.of(2026, 9, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        ActivityCoreView walk = ActivityCoreView.builder().id(walkId).sportType("walking")
                .startedAt(OffsetDateTime.of(2026, 9, 3, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(known, walk));
        when(activityMetricRepository.findNumericValues(List.of(knownId, walkId), "training_stress_score"))
                .thenReturn(Map.of(knownId, BigDecimal.valueOf(80)));

        service.recalculateAll();

        // the day after the walk still has CTL: no 84-day warm-up was started by it
        assertThat(rebuilt(LocalDate.of(2026, 9, 4), "ctl")).hasValueSatisfying(value -> assertThat(value).isPositive());
    }

    @Test
    void recalculateAll_anUnknownRideTodayDoesNotEraseThePmcHistory() {
        UUID knownId = UUID.randomUUID();
        UUID unknownId = UUID.randomUUID();
        ActivityCoreView known = ActivityCoreView.builder().deviceWatts(true).id(knownId)
                .startedAt(OffsetDateTime.of(2026, 8, 30, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        ActivityCoreView unknown = ActivityCoreView.builder().id(unknownId)
                .startedAt(CLOCK.instant().atOffset(ZoneOffset.UTC)).build();
        List<UUID> ids = List.of(knownId, unknownId);
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(known, unknown));
        when(activityMetricRepository.findNumericValues(ids, "training_stress_score"))
                .thenReturn(Map.of(knownId, BigDecimal.valueOf(80)));

        service.recalculateAll();

        assertThat(rebuilt(LocalDate.of(2026, 9, 5), "ctl")).hasValueSatisfying(value -> assertThat(value).isPositive());
        assertThat(rebuilt(LocalDate.of(2026, 9, 5), "training_monotony")).isPresent();
    }

    @Test
    void aShortChainStoresNoMonotonyInsteadOfZeroWithAWarning() {
        UUID id = UUID.randomUUID();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(ActivityCoreView.builder().id(id)
                .startedAt(CLOCK.instant().atOffset(ZoneOffset.UTC).minusDays(2)).build()));
        when(activityMetricRepository.findNumericValues(List.of(id), "training_stress_score")).thenReturn(Map.of(id, BigDecimal.valueOf(60)));

        service.recalculateAll();

        assertThat(rebuilt(TODAY, "training_monotony_warning")).isEmpty();
    }

    @Test
    void recalculateAllPersistsUnknownLoadCoverageAndProvenance() {
        UUID knownId = UUID.randomUUID();
        UUID unknownId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2026, 8, 20);
        ActivityCoreView known = ActivityCoreView.builder().deviceWatts(true).id(knownId).startedAt(date.atStartOfDay().atOffset(ZoneOffset.UTC)).build();
        ActivityCoreView unknown = ActivityCoreView.builder().deviceWatts(true).id(unknownId).startedAt(date.atTime(18, 0).atOffset(ZoneOffset.UTC)).build();
        List<UUID> ids = List.of(knownId, unknownId);
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(known, unknown));
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.empty());
        when(activityMetricRepository.findNumericValues(ids, "training_stress_score"))
                .thenReturn(Map.of(knownId, BigDecimal.valueOf(60)));
        when(activityMetricRepository.findNumericValues(ids, "hr_training_stress_score")).thenReturn(Map.of());
        when(activityMetricRepository.findNumericValues(ids, "normalized_power")).thenReturn(Map.of());

        service.recalculateAll();

        assertThat(rebuilt(date, "training_load_coverage")).contains(0.5);
        assertThat(rebuiltResult(date, "training_load_provenance").orElseThrow().getJsonValue())
                .containsEntry("POWER_TSS", 1).containsEntry("UNKNOWN", 1);
    }
}
