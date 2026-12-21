package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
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

        verify(dailyMetricRepository, atLeastOnce()).save(any(), any());
        verify(dailyMetricRepository, atLeastOnce()).saveAll(any(), any());
    }

    @Test
    void recalculateAll_dropsStaleDerivedRowsBeforeWritingThemAgain() {
        // a day that became incomplete is skipped by the rebuild; its old tsb must not survive
        UUID activityId = UUID.randomUUID();
        ActivityCoreView activity = ActivityCoreView.builder().deviceWatts(true).id(activityId)
                .startedAt(OffsetDateTime.of(2024, 6, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(activity));
        when(activityMetricRepository.findNumericValues(List.of(activityId), "training_stress_score"))
                .thenReturn(Map.of(activityId, BigDecimal.valueOf(75)));

        service.recalculateAll();

        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dailyMetricRepository);
        @SuppressWarnings("unchecked")
        org.mockito.ArgumentCaptor<java.util.Collection<String>> names = org.mockito.ArgumentCaptor.forClass(java.util.Collection.class);
        order.verify(dailyMetricRepository).deleteByNames(names.capture());
        order.verify(dailyMetricRepository, atLeastOnce()).save(any(), any());
        org.assertj.core.api.Assertions.assertThat(names.getValue())
                .contains("daily_tss", "ctl", "atl", "tsb", "readiness", "training_monotony", "training_load_coverage")
                .contains(MetricNames.ESTIMATED_FTP)
                .doesNotContain(MetricNames.FTP, "srpe_load");
    }

    private static final LocalDate TODAY = LocalDate.of(2026, 9, 9);

    private ActivityCoreView powerRide(UUID id, LocalDate date) {
        return ActivityCoreView.builder().deviceWatts(true).id(id).movingTimeSec(3600)
                .startedAt(date.atTime(8, 0).atOffset(ZoneOffset.UTC)).build();
    }

    private List<MetricResult> savedOn(LocalDate date) {
        ArgumentCaptor<MetricResult> captor = ArgumentCaptor.forClass(MetricResult.class);
        verify(dailyMetricRepository, atLeastOnce()).save(eq(date), captor.capture());
        return captor.getAllValues();
    }

    private Optional<Double> saved(List<MetricResult> metrics, String name) {
        return metrics.stream().filter(m -> name.equals(m.getMetricName()))
                .map(m -> m.getNumericValue().doubleValue()).findFirst();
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

        List<MetricResult> today = savedOn(TODAY);
        assertThat(saved(today, MetricNames.FTP)).contains(200.0);
        assertThat(saved(today, MetricNames.ESTIMATED_FTP)).hasValueSatisfying(v -> assertThat(v).isEqualTo(261.0, org.assertj.core.data.Offset.offset(0.5)));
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

        assertThat(saved(savedOn(TODAY), MetricNames.FTP)).contains(320.0);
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

        verify(dailyMetricRepository, never()).save(any(), argThat(m -> MetricNames.FTP.equals(m.getMetricName())));
        assertThat(saved(savedOn(TODAY), MetricNames.ESTIMATED_FTP)).isPresent();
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

        verify(dailyMetricRepository, never()).save(any(), argThat(m -> MetricNames.ESTIMATED_FTP.equals(m.getMetricName())));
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
        assertThat(saved(savedOn(TODAY), "daily_tss")).contains(81.0);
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

        verify(dailyMetricRepository, never()).save(eq(TODAY), argThat(m -> "daily_tss".equals(m.getMetricName())));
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

        ArgumentCaptor<MetricResult> metricCaptor = ArgumentCaptor.forClass(MetricResult.class);
        verify(dailyMetricRepository, atLeastOnce()).save(any(), metricCaptor.capture());
        assertThat(metricCaptor.getAllValues()).anySatisfy(metric -> {
            assertThat(metric.getMetricName()).isEqualTo("training_load_coverage");
            assertThat(metric.getNumericValue()).isZero();
        });
        verify(dailyMetricRepository, never()).save(eq(LocalDate.of(2024, 6, 1)),
                argThat(metric -> "daily_tss".equals(metric.getMetricName())));
        // the unknown day itself gets no CTL/ATL/TSB (later days do, after the warm-up)
        verify(dailyMetricRepository, never()).saveAll(eq(LocalDate.of(2024, 6, 1)), any());
        // the undated profile FTP is written for today only, never back-dated
        verify(dailyMetricRepository, never()).save(eq(LocalDate.of(2024, 6, 1)),
                argThat(metric -> MetricNames.FTP.equals(metric.getMetricName())));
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

        verify(dailyMetricRepository, never()).save(eq(date), argThat(metric ->
                "normalized_power".equals(metric.getMetricName())
                        || "efficiency_factor".equals(metric.getMetricName())));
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
        verify(dailyMetricRepository).saveAll(eq(LocalDate.of(2026, 9, 9)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()) && metric.getNumericValue().signum() > 0)));
        // the warm-up right after the unknown day stays empty: CTL there would be biased by the unknown seed
        verify(dailyMetricRepository, never()).saveAll(eq(LocalDate.of(2023, 7, 1)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()))));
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
        verify(dailyMetricRepository).saveAll(eq(LocalDate.of(2023, 6, 10)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()) && metric.getNumericValue().signum() > 0)));
        // warm-up: 84 days after the unknown day stay empty, the 85th is published
        verify(dailyMetricRepository, never()).saveAll(eq(LocalDate.of(2023, 9, 13)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()))));
        verify(dailyMetricRepository).saveAll(eq(LocalDate.of(2023, 9, 14)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()))));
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
        verify(dailyMetricRepository).saveAll(eq(LocalDate.of(2026, 9, 4)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()) && metric.getNumericValue().signum() > 0)));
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

        verify(dailyMetricRepository).saveAll(eq(LocalDate.of(2026, 9, 5)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "ctl".equals(metric.getMetricName()) && metric.getNumericValue().signum() > 0)));
        verify(dailyMetricRepository).saveAll(eq(LocalDate.of(2026, 9, 5)), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "training_monotony".equals(metric.getMetricName()))));
    }

    @Test
    void aShortChainStoresNoMonotonyInsteadOfZeroWithAWarning() {
        UUID id = UUID.randomUUID();
        when(activityReadRepository.findCoresBetween(any(), any())).thenReturn(List.of(ActivityCoreView.builder().id(id)
                .startedAt(CLOCK.instant().atOffset(ZoneOffset.UTC).minusDays(2)).build()));
        when(activityMetricRepository.findNumericValues(List.of(id), "training_stress_score")).thenReturn(Map.of(id, BigDecimal.valueOf(60)));

        service.recalculateAll();

        verify(dailyMetricRepository, org.mockito.Mockito.never()).saveAll(any(), argThat(metrics -> metrics.stream()
                .anyMatch(metric -> "training_monotony_warning".equals(metric.getMetricName()))));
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

        verify(dailyMetricRepository).save(eq(date), argThat(metric ->
                "training_load_coverage".equals(metric.getMetricName())
                        && metric.getNumericValue().compareTo(BigDecimal.valueOf(0.5)) == 0));
        verify(dailyMetricRepository).save(eq(date), argThat(metric ->
                "training_load_provenance".equals(metric.getMetricName())
                        && Integer.valueOf(1).equals(metric.getJsonValue().get("POWER_TSS"))
                        && Integer.valueOf(1).equals(metric.getJsonValue().get("UNKNOWN"))));
    }
}
