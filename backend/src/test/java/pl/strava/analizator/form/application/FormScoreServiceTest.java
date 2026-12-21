package pl.strava.analizator.form.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.form.application.dto.ActivityFormDto;
import pl.strava.analizator.form.application.dto.FormHistoryDto;
import pl.strava.analizator.form.application.dto.FormModelStatusDto;
import pl.strava.analizator.form.application.dto.FormTargetMetricsDto;
import pl.strava.analizator.form.domain.ActivityFormScore;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.EffortForm;
import pl.strava.analizator.form.domain.FormClass;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.form.domain.port.FormModelPort;
import pl.strava.analizator.form.domain.port.FormScoreRepository;
import pl.strava.analizator.domain.port.ProcessingJobRepository;
import pl.strava.analizator.segments.domain.port.SegmentRepository;

@ExtendWith(MockitoExtension.class)
class FormScoreServiceTest {

    private static final LocalDate DAY = LocalDate.of(2026, 5, 10);

    @Mock private FormScoreRepository repository;
    @Mock private FormModelPort modelPort;
    @Mock private ProcessingJobRepository jobRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private SegmentRepository segmentRepository;

    private FormScoreService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-09-26T10:00:00Z"), ZoneId.of("Europe/Warsaw"));
        service = new FormScoreService(repository, modelPort, jobRepository, activityRepository, segmentRepository, clock,
                new com.fasterxml.jackson.databind.ObjectMapper());
    }

    @Test
    void neverTrainedModelReportsOnlyTheFlag() {
        when(modelPort.isEnabled()).thenReturn(false);
        when(repository.findLatestRun(FormModelRun.KIND_DAY_FORM)).thenReturn(Optional.empty());
        when(repository.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM)).thenReturn(Optional.empty());
        when(jobRepository.findActive(FormModelJobService.JOB_TYPE)).thenReturn(Optional.empty());

        FormModelStatusDto status = service.status();

        assertThat(status.isEnabled()).isFalse();
        assertThat(status.getStatus()).isNull();
        assertThat(status.getTargets()).isEmpty();
    }

    @Test
    void actualSpeedUsesTheMovingTimeLikeTheExpectation() {
        SegmentEffort effort = SegmentEffort.builder().distanceM(java.math.BigDecimal.valueOf(1000))
                .movingTimeSec(100).elapsedTimeSec(125).build();

        var dto = FormScoreService.toDto(new EffortForm(UUID.randomUUID(), UUID.randomUUID(), 1L, 9.5, 0.05, null, null),
                effort, null);

        // 36 km/h over moving time (elapsed would give 28.8, below the 34.2 expected next to a +5 %)
        assertThat(dto.getActualSpeedKmh()).isEqualTo(36.0);
    }

    @Test
    void aRunLeftRunningByARestartIsReportedFailed() {
        when(modelPort.isEnabled()).thenReturn(true);
        when(repository.findLatestRun(FormModelRun.KIND_DAY_FORM)).thenReturn(Optional.of(FormModelRun.builder()
                .modelKind(FormModelRun.KIND_DAY_FORM).status("RUNNING").startedAt(Instant.parse("2026-09-20T10:00:00Z")).build()));
        when(repository.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM)).thenReturn(Optional.empty());
        when(jobRepository.findActive(FormModelJobService.JOB_TYPE)).thenReturn(Optional.empty());

        FormModelStatusDto status = service.status();

        assertThat(status.getStatus()).isEqualTo("FAILED");
        assertThat(status.getErrorMessage()).contains("interrupted");
    }

    @Test
    void modelCardExposesChampionAgainstBaseline() {
        List<FormTargetMetricsDto> targets = FormScoreService.targets(Map.of("targets", Map.of(
                "speed", Map.of("champion", "lightgbm", "trusted", true, "scoredRows", 900,
                        "algorithms", Map.of("baseline", Map.of("mae", 0.061, "rows", 900),
                                "lightgbm", Map.of("mae", 0.043, "rows", 900))),
                "power", Map.of("champion", "baseline", "trusted", false))));

        assertThat(targets).hasSize(2);
        FormTargetMetricsDto speed = targets.get(0);
        assertThat(speed.getTarget()).isEqualTo("speed");
        assertThat(speed.isTrusted()).isTrue();
        assertThat(speed.getBaselineMae()).isEqualTo(0.061);
        assertThat(speed.getChampionMae()).isEqualTo(0.043);
        assertThat(speed.getAlgorithms()).extracting("name").containsExactly("baseline", "lightgbm");
        assertThat(targets.get(1).isTrusted()).isFalse();
    }

    @Test
    void historyListsBestAndWorstRidesByZScore() {
        UUID great = UUID.randomUUID();
        UUID good = UUID.randomUUID();
        UUID bad = UUID.randomUUID();
        when(repository.findActivityScores(any(), any())).thenReturn(List.of(
                score(good, FormClass.GOOD, 1.2), score(bad, FormClass.BAD, -1.7),
                score(great, FormClass.GOOD, 2.5), score(UUID.randomUUID(), FormClass.NORMAL, 0.1)));
        when(repository.findDailyScores(any(), any())).thenReturn(List.of(
                new DailyFormScore(DAY, 0.0296, 0.0, 0.0296, 1.5, FormClass.GOOD, 0.6, 1, 4)));
        when(activityRepository.findNamesByIds(anyList())).thenReturn(Map.of(great, "Great ride"));

        FormHistoryDto history = service.history(null, null);

        assertThat(history.getTo()).isEqualTo(LocalDate.of(2026, 9, 27));
        assertThat(history.getFrom()).isEqualTo(LocalDate.of(2026, 9, 27).minusDays(365));
        assertThat(history.getBest()).extracting("activityId").containsExactly(great, good);
        assertThat(history.getBest().get(0).getActivityName()).isEqualTo("Great ride");
        assertThat(history.getWorst()).extracting("activityId").containsExactly(bad);
        assertThat(history.getDays().get(0).getFormIndexPct()).isEqualTo(3.0);
    }

    @Test
    void activityBreakdownShowsSegmentsBestFirst() {
        UUID activity = UUID.randomUUID();
        UUID climb = UUID.randomUUID();
        UUID flat = UUID.randomUUID();
        when(repository.findActivityScore(activity)).thenReturn(Optional.of(score(activity, FormClass.GOOD, 1.4)));
        when(repository.findEffortForms(activity)).thenReturn(List.of(
                new EffortForm(flat, activity, 2L, 9.0, -0.01, null, null),
                new EffortForm(climb, activity, 1L, 5.0, 0.02, 240.0, 0.05)));
        when(segmentRepository.findEffortsByActivity(activity)).thenReturn(List.of(
                SegmentEffort.builder().id(climb).segmentId(1L).elapsedTimeSec(200).distanceM(new BigDecimal("1000"))
                        .averagePowerW((short) 252).build(),
                SegmentEffort.builder().id(flat).segmentId(2L).elapsedTimeSec(100).distanceM(new BigDecimal("900")).build()));
        when(segmentRepository.findSegment(1L)).thenReturn(Optional.of(Segment.builder().id(1L).name("Climb").build()));
        when(segmentRepository.findSegment(2L)).thenReturn(Optional.of(Segment.builder().id(2L).name("Flat").build()));
        when(activityRepository.findNamesByIds(anyList())).thenReturn(Map.of(activity, "Morning ride"));
        when(repository.findLatestCompletedRun(FormModelRun.KIND_DAY_FORM)).thenReturn(Optional.empty());

        ActivityFormDto dto = service.activity(activity).orElseThrow();

        assertThat(dto.getSummary().getActivityName()).isEqualTo("Morning ride");
        assertThat(dto.getEfforts()).extracting("segmentName").containsExactly("Climb", "Flat");
        assertThat(dto.getEfforts().get(0).getActualPowerW()).isEqualTo(252);
        assertThat(dto.getEfforts().get(0).getExpectedSpeedKmh()).isEqualTo(18.0);
        assertThat(dto.getEfforts().get(1).getActualPowerW()).isNull();
        assertThat(dto.getEfforts().get(1).getSpeedDeltaPct()).isEqualTo(-1.0);
    }

    @Test
    void activityWithoutScoreIsEmpty() {
        UUID activity = UUID.randomUUID();
        when(repository.findActivityScore(activity)).thenReturn(Optional.empty());

        assertThat(service.activity(activity)).isEmpty();
    }

    private static ActivityFormScore score(UUID activityId, FormClass formClass, double z) {
        return new ActivityFormScore(activityId, DAY, 0.02, 0.0, 0.02, z, formClass, 0.5, 4.0, 4);
    }
}
