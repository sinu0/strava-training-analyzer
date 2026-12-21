package pl.strava.analizator.application;

import pl.strava.analizator.health.application.HealthService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.application.dto.ActivitySummaryPageDto;
import pl.strava.analizator.application.dto.ActivitySummaryDto;
import pl.strava.analizator.application.dto.ActivityDataQualityDto;
import pl.strava.analizator.application.dto.AdaptiveCoachResponse;
import pl.strava.analizator.application.dto.PmcDataDto;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;

@ExtendWith(MockitoExtension.class)
class V2TodayServiceTest {

    @Mock private CoachService coachService;
    @Mock private V2ActivityService activityService;
    @Mock private TrainingLoadService trainingLoadService;
    @Mock private TrainingPlanService trainingPlanService;
    @Mock private StravaSyncService syncService;
    @Mock private ActivityDataQualityService dataQualityService;
    @Mock private AthleteProfileRepository athleteProfileRepository;
    @Mock private HealthService healthService;
    @Mock private pl.strava.analizator.application.fitness.TrainingStateService trainingStateService;
    @Mock private PlanDayCompletion planCompletion;

    private V2TodayService service;

    @BeforeEach
    void setUp() {
        service = new V2TodayService(java.time.Clock.systemDefaultZone(), coachService, activityService, trainingLoadService,
                trainingPlanService, syncService, dataQualityService,
                athleteProfileRepository, healthService, trainingStateService, planCompletion);
    }

    @Test
    void noDataIsUnknownAndNeverPresentedAsZeroLoad() {
        when(activityService.findActivities(isNull(), isNull(), any(), anyInt(), anyInt()))
                .thenReturn(ActivitySummaryPageDto.builder().items(List.of()).build());
        when(trainingLoadService.getLoad(any(), any())).thenReturn(pl.strava.analizator.application.dto.LoadAnalyticsDto.builder().availability(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN).points(List.of()).build());
        when(trainingPlanService.getPlans(any(), any())).thenReturn(List.of());
        when(syncService.getLastSyncStatus())
                .thenReturn(new SyncStatus("idle", null, 0, 0, null));
        when(coachService.getTodayDecision()).thenThrow(new IllegalStateException("no data"));

        var result = service.getToday();

        assertThat(result.getDataStatus()).isEqualTo("UNKNOWN");
        assertThat(result.getLoad()).isNull();
        assertThat(result.getRecommendation()).isNull();
        assertThat(result.getConfidence().getLevel()).isEqualTo("LOW");
        assertThat(result.getConfidence().getReasons()).isNotEmpty();
    }

    @Test
    void lastRideSkipsLaterGymSessionsAndDoesTodaysOnlyPlan() {
        UUID rideId = UUID.randomUUID();
        ActivitySummaryDto gym = ActivitySummaryDto.builder().id(UUID.randomUUID()).name("Siłownia").sportType("strength")
                .startedAt(OffsetDateTime.now()).build();
        ActivitySummaryDto ride = ActivitySummaryDto.builder().id(rideId).name("Zwift").sportType("virtual_ride")
                .startedAt(OffsetDateTime.now().minusMinutes(1)).build();
        when(activityService.findActivities(isNull(), isNull(), any(), anyInt(), anyInt()))
                .thenReturn(ActivitySummaryPageDto.builder().items(List.of(gym, ride)).build());
        when(dataQualityService.get(rideId)).thenReturn(ActivityDataQualityDto.builder()
                .activityId(rideId).status("AVAILABLE").issues(List.of()).build());
        when(trainingLoadService.getLoad(any(), any())).thenReturn(pl.strava.analizator.application.dto.LoadAnalyticsDto.builder()
                .availability(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN).points(List.of()).build());
        LocalDate today = LocalDate.now();
        when(trainingPlanService.getPlans(any(), any())).thenReturn(List.of(
                pl.strava.analizator.application.dto.TrainingPlanDto.builder().id(UUID.randomUUID()).date(today).status("PLANNED").build(),
                pl.strava.analizator.application.dto.TrainingPlanDto.builder().id(UUID.randomUUID()).date(today.plusDays(2)).status("PLANNED").build()));
        when(syncService.getLastSyncStatus()).thenReturn(new SyncStatus("completed", null, 0, 0, null));
        when(coachService.getTodayDecision()).thenThrow(new IllegalStateException("no recommendation"));
        when(planCompletion.doneByTheDaysRide(today)).thenReturn(true);

        var result = service.getToday();

        assertThat(result.getLastActivity().getId()).isEqualTo(rideId);
        assertThat(result.getNextTraining().getDate()).isEqualTo(today.plusDays(2));
    }

    @Test
    void partialLatestActivityQualityIsVisibleAndCannotProduceHighConfidence() {
        UUID activityId = UUID.randomUUID();
        ActivitySummaryDto activity = ActivitySummaryDto.builder()
                .id(activityId).name("Test").sportType("cycling").startedAt(OffsetDateTime.now()).build();
        when(activityService.findActivities(isNull(), isNull(), any(), anyInt(), anyInt()))
                .thenReturn(ActivitySummaryPageDto.builder().items(List.of(activity)).build());
        when(dataQualityService.get(activityId)).thenReturn(ActivityDataQualityDto.builder()
                .activityId(activityId).status("PARTIAL").issues(List.of("MISSING_TRAINING_STREAM")).build());
        when(trainingLoadService.getLoad(any(), any())).thenReturn(pl.strava.analizator.application.dto.LoadAnalyticsDto.builder().availability(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN).points(List.of()).build());
        when(trainingPlanService.getPlans(any(), any())).thenReturn(List.of());
        when(syncService.getLastSyncStatus())
                .thenReturn(new SyncStatus("completed", null, 0, 0, null));
        when(coachService.getTodayDecision()).thenThrow(new IllegalStateException("no recommendation"));

        var result = service.getToday();

        assertThat(result.getDataStatus()).isEqualTo("PARTIAL");
        assertThat(result.getConfidence().getLevel()).isNotEqualTo("HIGH");
        assertThat(result.getEvidence()).anyMatch(item -> "DATA_QUALITY".equals(item.getCode())
                && "Jakość ostatniej aktywności: częściowa".equals(item.getMessage()));
    }

    @Test
    void lowLoadCoveragePreventsHighConfidenceEvenWhenPmcHasNumbers() {
        UUID activityId = UUID.randomUUID();
        LocalDate today = LocalDate.now();
        ActivitySummaryDto activity = ActivitySummaryDto.builder()
                .id(activityId).name("Test").sportType("cycling").startedAt(OffsetDateTime.now()).build();
        when(activityService.findActivities(isNull(), isNull(), any(), anyInt(), anyInt()))
                .thenReturn(ActivitySummaryPageDto.builder().items(List.of(activity)).build());
        when(dataQualityService.get(activityId)).thenReturn(ActivityDataQualityDto.builder()
                .activityId(activityId).status("AVAILABLE").issues(List.of()).build());
        when(trainingLoadService.getLoad(any(), any())).thenReturn(pl.strava.analizator.application.dto.LoadAnalyticsDto.builder()
                .availability(pl.strava.analizator.domain.model.DataAvailability.PARTIAL).coverage(BigDecimal.valueOf(0.4)).temporalCoverage(BigDecimal.ONE)
                .points(List.of(PmcDataDto.builder().date(today).ctl(BigDecimal.valueOf(42)).atl(BigDecimal.valueOf(50))
                        .tsb(BigDecimal.valueOf(-8)).build())).build());
        when(athleteProfileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder()
                .ftpWatts((short) 230).lthrBpm((short) 171).build()));
        when(healthService.getRecoveryStatus(today)).thenReturn(
                new HealthService.RecoveryStatus(75, pl.strava.analizator.domain.model.DataAvailability.AVAILABLE, "dobra", "ok", List.of()));
        when(trainingPlanService.getPlans(any(), any())).thenReturn(List.of());
        when(syncService.getLastSyncStatus()).thenReturn(new SyncStatus("completed", null, 0, 0, null));
        when(coachService.getTodayDecision()).thenReturn(AdaptiveCoachResponse.builder()
                .decision("TRAIN").reasoning(List.of()).insight("Trening")
                .bestSession(AdaptiveCoachResponse.SessionOptionDto.builder()
                        .type("ENDURANCE").durationMinutes(60).targetTss(50.0).description("Spokojnie").build())
                .build());

        var result = service.getToday();

        assertThat(result.getConfidence().getLevel()).isEqualTo("MEDIUM");
        assertThat(result.getConfidence().getReasons()).anyMatch(reason -> reason.contains("40%"));
        assertThat(result.getDataStatus()).isEqualTo("PARTIAL");
    }

    @Test
    void trainingStateMessagesExistForActionableStates() {
        org.assertj.core.api.Assertions.assertThat(V2TodayService.trainingStateMessage("OVERREACHING_SUSPECTED")).contains("przeciążenie");
        org.assertj.core.api.Assertions.assertThat(V2TodayService.trainingStateMessage("NEUTRAL")).isNull();
    }

    @Test
    void theLastRideIsFoundBehindAPageOfGymSessions() {
        List<ActivitySummaryDto> gyms = java.util.stream.IntStream.range(0, 50).mapToObj(i -> ActivitySummaryDto.builder()
                .id(UUID.randomUUID()).sportType("strength").startedAt(OffsetDateTime.now().minusDays(i)).build()).toList();
        ActivitySummaryDto ride = ActivitySummaryDto.builder().id(UUID.randomUUID()).sportType("cycling")
                .startedAt(OffsetDateTime.now().minusDays(60)).build();
        when(activityService.findActivities(isNull(), isNull(), any(), org.mockito.ArgumentMatchers.eq(0), anyInt()))
                .thenReturn(ActivitySummaryPageDto.builder().items(gyms).build());
        when(activityService.findActivities(isNull(), isNull(), any(), org.mockito.ArgumentMatchers.eq(1), anyInt()))
                .thenReturn(ActivitySummaryPageDto.builder().items(List.of(ride)).build());
        when(trainingLoadService.getLoad(any(), any())).thenReturn(pl.strava.analizator.application.dto.LoadAnalyticsDto.builder()
                .availability(pl.strava.analizator.domain.model.DataAvailability.UNKNOWN).points(List.of()).build());
        when(syncService.getLastSyncStatus()).thenReturn(new SyncStatus("completed", null, 0, 0, null));
        when(coachService.getTodayDecision()).thenThrow(new IllegalStateException("no recommendation"));

        assertThat(service.getToday().getLastActivity().getId()).isEqualTo(ride.getId());
    }
}

