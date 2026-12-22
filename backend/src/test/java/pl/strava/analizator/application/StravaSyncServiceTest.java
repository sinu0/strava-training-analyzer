package pl.strava.analizator.application;

import pl.strava.analizator.segments.application.SegmentAnalysisService;
import pl.strava.analizator.records.application.PersonalRecordService;
import pl.strava.analizator.routes.application.RouteMatchingService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.domain.metrics.LapMetricsService;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.model.SyncState;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.SyncStateRepository;
@ExtendWith(MockitoExtension.class)
class StravaSyncServiceTest {

    @Mock private AthleteProfileRepository profileRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private ActivityMetricRepository activityMetricRepository;
    @Mock private MetricRegistry metricRegistry;
    @Mock private MetricPersistenceService metricPersistenceService;
    @Mock private DailyMetricsService dailyMetricsService;
    @Mock private SyncDataSource syncDataSource;
    @Mock private SyncStateRepository syncStateRepository;
    @Mock private HeatmapService heatmapService;
    @Mock private LapMetricsService lapMetricsService;
    @Mock private WorkoutEvaluationService workoutEvaluationService;
    @Mock private ActivityTrainingEffectRepository trainingEffectRepository;
    @Mock private AutoSyncConfigPort autoSyncConfigPort;
    @Mock private ActivityDataQualityService dataQualityService;
    @Mock private PersonalRecordService personalRecordService;
    @Mock private SegmentAnalysisService segmentAnalysisService;
    @Mock private RouteMatchingService routeMatchingService;
    @Mock private WorkoutActivityMatchingService workoutActivityMatchingService;

    private SyncStatusTracker statusTracker;
    private StravaSyncService syncService;

    @BeforeEach
    void setUp() {
        statusTracker = new SyncStatusTracker(syncStateRepository);
        syncService = newSyncService(new ActivityImportPipeline(metricRegistry, metricPersistenceService,
                workoutEvaluationService, trainingEffectRepository, heatmapService,
                dataQualityService, segmentAnalysisService, routeMatchingService,
                workoutActivityMatchingService));
        lenient().when(syncStateRepository.findFirst()).thenReturn(Optional.empty());
        lenient().when(lapMetricsService.enrichLaps(any(), any()))
                .thenAnswer(i -> ((Activity) i.getArgument(0)).getLaps());
    }

    private StravaSyncService newSyncService(ActivityImportPipeline pipeline) {
        return new StravaSyncService(profileRepository, activityRepository,
                dailyMetricsService, syncDataSource, statusTracker, lapMetricsService, autoSyncConfigPort, personalRecordService, pipeline,
                new FtpHistoryService(org.mockito.Mockito.mock(pl.strava.analizator.domain.port.FtpHistoryRepository.class), java.time.Clock.systemUTC()));
    }

    @Test
    void syncRecentImportsNewActivities() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .name("Test Athlete")
                .build();

        Activity activity = Activity.builder()
                .externalId("99")
                .source("strava")
                .sportType("cycling")
                .name("Test Ride")
                .build();

        Activity fullActivity = Activity.builder()
                .externalId("99")
                .source("strava")
                .sportType("cycling")
                .name("Test Ride")
                .powerStream(new int[]{200, 210})
                .build();

        Activity savedActivity = Activity.builder()
                .id(UUID.randomUUID())
                .externalId("99")
                .source("strava")
                .sportType("cycling")
                .name("Test Ride")
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(activity));
        when(syncDataSource.fetchActivityWithStreams(any(), anyString())).thenReturn(fullActivity);
        when(activityRepository.save(any())).thenReturn(savedActivity);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(1);
        verify(activityRepository).save(any());
        verify(dailyMetricsService).recalculateAll();
        verify(heatmapService).invalidate(savedActivity.getId());
        verify(heatmapService).refreshAsync();
    }

    @Test
    void aRideStartingInTheFutureDoesNotPushTheRecentAnchorPastNow() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava"))
                .thenReturn(Optional.of(OffsetDateTime.now().plusYears(4)));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of());

        syncService.syncRecent();

        long expected = OffsetDateTime.now().minusDays(7).toEpochSecond();
        verify(syncDataSource).fetchActivitiesPage(eq(profile), eq(1),
                argThat(after -> Math.abs(after - expected) < 60));
    }

    @Test
    void syncRecentLooksAWeekBackSoAnEarlierFailedRideIsFetchedAgain() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        OffsetDateTime latest = OffsetDateTime.parse("2026-11-10T08:00:00Z");
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava")).thenReturn(Optional.of(latest));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of());

        syncService.syncRecent();

        verify(syncDataSource).fetchActivitiesPage(profile, 1, latest.minusDays(7).toEpochSecond());
    }

    @Test
    void stravaDownForSeveralRidesInARowFailsTheSyncInsteadOfCompletingIt() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary("A"), summary("B"), summary("C")));
        when(syncDataSource.fetchActivityWithStreams(any(), anyString()))
                .thenThrow(new TransientSourceException("Strava 503", null));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncRecent())
                .isInstanceOf(TransientSourceException.class);
        assertThat(syncService.getLastSyncStatus().getStatus()).isEqualTo("failed");
    }

    @Test
    void oneRideThatKeepsFailingDoesNotBlockTheOthers() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity full = Activity.builder().externalId("B").source("strava").sportType("cycling").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary("A"), summary("B")));
        when(syncDataSource.fetchActivityWithStreams(any(), eq("A"))).thenThrow(new TransientSourceException("read timeout", null));
        when(syncDataSource.fetchActivityWithStreams(any(), eq("B"))).thenReturn(full);
        when(activityRepository.save(any())).thenReturn(full.toBuilder().id(UUID.randomUUID()).build());
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = syncService.syncFull();

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(1);
        assertThat(status.getFailed()).isEqualTo(1);
    }

    @Test
    void ridesStoredBeforeTheRunBrokeOffReachTheDailyMetrics() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity full = Activity.builder().externalId("A").source("strava").sportType("cycling").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any()))
                .thenReturn(List.of(summary("A"), summary("B"), summary("C"), summary("D")));
        when(syncDataSource.fetchActivityWithStreams(any(), eq("A"))).thenReturn(full);
        when(syncDataSource.fetchActivityWithStreams(any(), org.mockito.ArgumentMatchers.argThat(id -> !"A".equals(id))))
                .thenThrow(new TransientSourceException("Strava 503", null));
        when(activityRepository.save(any())).thenReturn(full.toBuilder().id(UUID.randomUUID()).build());
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncRecent())
                .isInstanceOf(TransientSourceException.class);
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void anEmptyStreamsFetchKeepsTheStreamsAlreadyStored() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity stored = Activity.builder().id(UUID.randomUUID()).externalId("A").source("strava").sportType("cycling")
                .heartrateStream(new int[] {120, 121}).build(); // no time or GPS stream: incomplete, so fetched again
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary("A")));
        when(activityRepository.findSyncedRide("A", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(stored, false, false)));
        when(activityRepository.findByExternalIdAndSource("A", "strava")).thenReturn(Optional.of(stored));
        when(syncDataSource.fetchActivityWithStreams(any(), eq("A"))).thenReturn(summary("A")); // /streams answered 4xx: none
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        syncService.syncRecent();

        var saved = org.mockito.ArgumentCaptor.forClass(Activity.class);
        verify(activityRepository, org.mockito.Mockito.atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues().get(0).getHeartrateStream()).containsExactly(120, 121);
    }

    @Test
    void aRideRenamedOnStravaIsUpdatedWithoutAFetchOrRecalculation() {
        Activity stored = processed(Activity.builder().externalId("A").source("strava").sportType("cycling").name("Morning Ride")
                .stravaSportType("Ride").trainer(false).commute(false));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(stored.toBuilder().id(null).name("Hill repeats").build()));
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        SyncStatus status = syncService.syncRecent();

        var saved = org.mockito.ArgumentCaptor.forClass(Activity.class);
        verify(activityRepository).save(saved.capture());
        assertThat(saved.getValue().getName()).isEqualTo("Hill repeats");
        assertThat(saved.getValue().getId()).isEqualTo(stored.getId());
        assertThat(status.getImported()).isEqualTo(1);
        verify(syncDataSource, org.mockito.Mockito.never()).fetchActivityWithStreams(any(), anyString());
        verify(metricRegistry, org.mockito.Mockito.never()).calculateAllActivityMetrics(any(), any());
    }

    @Test
    void aRideMarkedAsTrainerOnStravaLeavesTheMapAndGetsItsMetricsAgain() {
        Activity stored = processed(Activity.builder().externalId("A").source("strava").sportType("cycling").name("Ride")
                .stravaSportType("Ride").trainer(false).commute(false));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(stored.toBuilder().id(null).trainer(true).build()));
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        syncService.syncRecent();

        verify(heatmapService).invalidate(stored.getId());
        verify(metricRegistry).calculateAllActivityMetrics(org.mockito.ArgumentMatchers.argThat(Activity::isIndoor), any());
        verify(personalRecordService).rebuildRecords();
        verify(personalRecordService, org.mockito.Mockito.never()).detectNewRecords();
    }

    @Test
    void anUnchangedProcessedRideIsSkipped() {
        Activity stored = processed(Activity.builder().externalId("A").source("strava").sportType("cycling").name("Ride")
                .stravaSportType("Ride").trainer(false).commute(false));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(stored.toBuilder().id(null).build()));

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getSkipped()).isEqualTo(1);
        verify(activityRepository, org.mockito.Mockito.never()).save(any());
        verify(activityRepository, never()).findByExternalIdAndSource(anyString(), anyString()); // no streams loaded
    }

    @Test
    void aHiddenRideBackOnStravaWithAnEditIsShownAgainBeforeItIsSaved() {
        Activity stored = Activity.builder().id(UUID.randomUUID()).externalId("A").source("strava").sportType("cycling")
                .name("Ride").stravaSportType("Ride").trainer(false).commute(false).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder().id(UUID.randomUUID()).build()));
        when(activityRepository.findSyncedRide("A", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(stored, true, true)));
        when(activityRepository.clearDeletedOnSource("strava", List.of("A"))).thenReturn(1);
        when(activityRepository.findByExternalIdAndSource("A", "strava")).thenReturn(Optional.of(stored));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(stored.toBuilder().id(null).name("Renamed").build()));
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        SyncStatus status = syncService.syncRecent();

        var order = org.mockito.Mockito.inOrder(activityRepository);
        order.verify(activityRepository).clearDeletedOnSource("strava", List.of("A"));
        order.verify(activityRepository).save(argThat(a -> "Renamed".equals(a.getName())));
        assertThat(status.getImported()).isEqualTo(1);
        verify(personalRecordService).rebuildRecords();
    }

    @Test
    void aHiddenUnchangedRideBackOnStravaCountsAsAChange() {
        Activity stored = Activity.builder().id(UUID.randomUUID()).externalId("A").source("strava").sportType("cycling").name("Ride").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder().id(UUID.randomUUID()).build()));
        when(activityRepository.findSyncedRide("A", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(stored, true, true)));
        when(activityRepository.clearDeletedOnSource("strava", List.of("A"))).thenReturn(1);
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(stored.toBuilder().id(null).build()));

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getImported()).isEqualTo(1);
        verify(activityRepository, never()).save(any());
        verify(dailyMetricsService).recalculateAll();
        verify(personalRecordService).rebuildRecords();
        verify(heatmapService).reloadAsync();
    }

    private Activity processed(Activity.ActivityBuilder builder) {
        Activity stored = builder.id(UUID.randomUUID()).build();
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findSyncedRide(stored.getExternalId(), "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(stored, false, true)));
        lenient().when(activityRepository.findByExternalIdAndSource(stored.getExternalId(), "strava")).thenReturn(Optional.of(stored));
        return stored;
    }

    private static Activity summary(String externalId) {
        return Activity.builder().externalId(externalId).source("strava").sportType("cycling").build();
    }

    @Test
    void syncSkipsDuplicates() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .name("Test")
                .build();

        Activity activity = Activity.builder()
                .externalId("99")
                .source("strava")
                .sportType("cycling")
                .name("Existing")
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(activity));
        when(activityRepository.findSyncedRide("99", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(activity, false, false)));

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(0);
        assertThat(status.getSkipped()).isEqualTo(1);
        verify(dailyMetricsService, never()).recalculateAll();
    }

    @Test
    void syncRecentRepairsExistingActivityAfterPartialProcessingFailure() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .ftpWatts((short) 280)
                .build();
        UUID existingId = UUID.randomUUID();
        Activity summary = Activity.builder().externalId("100").source("strava").build();
        Activity partial = Activity.builder()
                .id(existingId)
                .externalId("100")
                .source("strava")
                .build();
        Activity repaired = Activity.builder()
                .externalId("100")
                .source("strava")
                .timeStream(new int[]{0, 1})
                .heartrateStream(new int[]{130, 132})
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary));
        when(activityRepository.findSyncedRide("100", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(partial, false, false)));
        when(activityRepository.findByExternalIdAndSource("100", "strava")).thenReturn(Optional.of(partial));
        when(syncDataSource.fetchActivityWithStreams(profile, "100")).thenReturn(repaired);
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getImported()).isEqualTo(1);
        verify(activityRepository).save(argThat(activity -> existingId.equals(activity.getId())
                && activity.getTimeStream() != null));
        verify(metricRegistry).calculateAllActivityMetrics(any(), any());
    }

    @Test
    void syncRecentDoesNotRefetchAProcessedRideWithoutStreams() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        UUID existingId = UUID.randomUUID();
        Activity manualEntry = Activity.builder().id(existingId).externalId("100").source("strava").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(Activity.builder().externalId("100").source("strava").build()));
        when(activityRepository.findSyncedRide("100", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(manualEntry, false, true)));

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getImported()).isZero();
        verify(syncDataSource, org.mockito.Mockito.never()).fetchActivityWithStreams(any(), anyString());
    }

    @Test
    void aRideStoredBeforeAFailingPipelineStepStillRebuildsTheDailyLoad() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(Activity.builder().externalId("100").source("strava").build()));
        when(syncDataSource.fetchActivityWithStreams(profile, "100")).thenReturn(Activity.builder().externalId("100").source("strava")
                .timeStream(new int[]{0, 1}).build());
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenThrow(new IllegalStateException("boom"));

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getFailed()).isEqualTo(1);
        verify(activityRepository).save(any());
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void syncStatusReturnsIdle() {
        assertThat(syncService.getLastSyncStatus().getStatus()).isEqualTo("idle");
    }

    @Test
    void autoSyncRetriesAfterRateLimitWindowExpires() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .build();
        OffsetDateTime latest = OffsetDateTime.now().minusHours(1);
        SyncState expiredRateLimit = SyncState.builder()
                .id(1L)
                .status("rate_limited")
                .lastSyncAt(Instant.now().minusSeconds(120))
                .rateLimitResetsAt(Instant.now().minusSeconds(60))
                .updatedAt(Instant.now().minusSeconds(120))
                .build();
        when(syncStateRepository.findFirst()).thenReturn(Optional.of(expiredRateLimit));
        when(autoSyncConfigPort.getIntervalMinutes()).thenReturn(60);
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava")).thenReturn(Optional.of(latest));
        when(syncDataSource.countNewActivities(profile, latest.toEpochSecond())).thenReturn(0);
        statusTracker.loadSyncStateFromDb();

        syncService.newActivitiesDue();

        verify(syncDataSource).countNewActivities(profile, latest.toEpochSecond());
    }

    @Test
    void autoSyncWaitsWhileRateLimitWindowIsActive() {
        SyncState activeRateLimit = SyncState.builder()
                .id(1L)
                .status("rate_limited")
                .lastSyncAt(Instant.now())
                .rateLimitResetsAt(Instant.now().plusSeconds(60))
                .updatedAt(Instant.now())
                .build();
        when(syncStateRepository.findFirst()).thenReturn(Optional.of(activeRateLimit));
        statusTracker.loadSyncStateFromDb();

        assertThat(syncService.newActivitiesDue()).isFalse();

        verify(syncDataSource, never()).countNewActivities(any(), anyLong());
    }

    @Test
    void autoSyncUsesRuntimeIntervalInsteadOfRunningOnEverySchedulerPoll() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .build();
        OffsetDateTime latest = OffsetDateTime.now().minusHours(1);

        when(autoSyncConfigPort.getIntervalMinutes()).thenReturn(60);
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava")).thenReturn(Optional.of(latest));
        when(syncDataSource.countNewActivities(profile, latest.toEpochSecond())).thenReturn(0);

        assertThat(syncService.newActivitiesDue()).isFalse();
        assertThat(syncService.newActivitiesDue()).isFalse();

        verify(syncDataSource).countNewActivities(profile, latest.toEpochSecond());
    }

    @Test
    void aFreshAnswerIsReusedUntilRidesAreImported() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        OffsetDateTime latest = OffsetDateTime.now().minusHours(3);
        OffsetDateTime imported = latest.plusHours(2);
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava"))
                .thenReturn(Optional.of(latest), Optional.of(latest), Optional.of(imported));
        when(syncDataSource.countNewActivities(profile, latest.toEpochSecond())).thenReturn(1);
        when(syncDataSource.countNewActivities(profile, imported.toEpochSecond())).thenReturn(0);

        assertThat(syncService.checkForNewActivities().count()).isEqualTo(1);
        assertThat(syncService.checkForNewActivities().count()).isEqualTo(1);
        verify(syncDataSource).countNewActivities(any(), anyLong());
        assertThat(syncService.checkForNewActivities().hasNew()).isFalse();
    }

    @Test
    void aFailedCheckSaysSoInsteadOfReportingNothingNew() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava")).thenReturn(Optional.of(OffsetDateTime.now().minusHours(1)));
        when(syncDataSource.countNewActivities(any(), anyLong()))
                .thenThrow(new RateLimitException(Instant.now().plusSeconds(60), null))
                .thenThrow(new IllegalStateException("down"));

        StravaSyncService.NewActivitiesCheck limited = syncService.checkForNewActivities();
        assertThat(limited.failure()).isEqualTo("RATE_LIMITED");
        assertThat(limited.checkedAt()).isNull();
        assertThat(syncService.checkForNewActivities().failure()).isEqualTo("UNAVAILABLE");
    }

    @Test
    void newActivitiesDueReportsNewRidesWithoutStartingASync() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        OffsetDateTime latest = OffsetDateTime.now().minusHours(1);
        when(autoSyncConfigPort.getIntervalMinutes()).thenReturn(60);
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findLatestStartedAtBySource("strava")).thenReturn(Optional.of(latest));
        when(syncDataSource.countNewActivities(profile, latest.toEpochSecond())).thenReturn(2);

        assertThat(syncService.newActivitiesDue()).isTrue();
        verify(syncDataSource, never()).fetchActivitiesPage(any(), anyInt(), any());
    }

    @Test
    void statusAnswersWhileAFullSyncIsRunning() throws Exception {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        java.util.concurrent.CountDownLatch inFetch = new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.CountDownLatch release = new java.util.concurrent.CountDownLatch(1);
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenAnswer(invocation -> {
            inFetch.countDown();
            release.await();
            return List.of();
        });
        Thread sync = new Thread(() -> syncService.syncFull());
        sync.start();
        try {
            assertThat(inFetch.await(5, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
            var status = java.util.concurrent.CompletableFuture.supplyAsync(syncService::getLastSyncStatus)
                    .get(2, java.util.concurrent.TimeUnit.SECONDS);
            assertThat(status.getStatus()).isEqualTo("in_progress");
        } finally {
            release.countDown();
            sync.join(5_000);
        }
    }

    // --- characterization: the post-import pipeline ---

    private AthleteProfile stubNewActivityImport(Activity saved) {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity summary = Activity.builder().externalId(saved.getExternalId()).source("strava").build();
        Activity full = saved.toBuilder().id(null).powerStream(new int[]{200}).timeStream(new int[]{0}).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary));
        when(syncDataSource.fetchActivityWithStreams(any(), anyString())).thenReturn(full);
        when(activityRepository.save(any())).thenReturn(saved);
        return profile;
    }

    private Activity savedRide() {
        return Activity.builder().id(UUID.randomUUID()).externalId("900").source("strava")
                .startedAt(OffsetDateTime.parse("2026-09-01T08:00:00Z")).build();
    }

    @Test
    void importRunsThePostStoreStepsInOrder() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        var effect = pl.strava.analizator.domain.model.ActivityTrainingEffect.builder().activityId(saved.getId()).build();
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of("np", org.mockito.Mockito.mock(MetricResult.class)));
        when(workoutEvaluationService.calculateTrainingEffect(any(), any())).thenReturn(effect);
        List<SyncStage> stages = new java.util.ArrayList<>();

        syncService.syncRecent(stages::add);

        var order = org.mockito.Mockito.inOrder(heatmapService, segmentAnalysisService, routeMatchingService,
                metricPersistenceService, trainingEffectRepository, dataQualityService,
                workoutActivityMatchingService, dailyMetricsService, personalRecordService);
        order.verify(heatmapService).invalidate(saved.getId());
        order.verify(heatmapService).refreshAsync();
        order.verify(segmentAnalysisService).importActivity(any(), any(), any());
        order.verify(routeMatchingService).matchActivity(saved);
        order.verify(metricPersistenceService).saveActivityMetrics(any(), any());
        order.verify(trainingEffectRepository).save(effect);
        order.verify(dataQualityService).assessAndSave(saved);
        order.verify(workoutActivityMatchingService).matchImported(saved);
        order.verify(dailyMetricsService).recalculateAll();
        order.verify(personalRecordService).detectNewRecords();
        assertThat(stages).containsExactly(
                SyncStage.FETCH_SUMMARY, SyncStage.FETCH_DETAIL,
                SyncStage.STORE_ACTIVITY, SyncStage.CALCULATE_METRICS,
                SyncStage.DERIVE_INSIGHTS, SyncStage.UPDATE_DAILY,
                SyncStage.DERIVE_INSIGHTS, SyncStage.COMPLETE);
    }

    @Test
    void oneFailingPostStoreStepDoesNotStopTheOthers() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        org.mockito.Mockito.doThrow(new RuntimeException("tiles")).when(heatmapService).invalidate(any());
        when(segmentAnalysisService.importActivity(any(), any(), any())).thenThrow(new RuntimeException("segments"));
        when(routeMatchingService.matchActivity(any())).thenThrow(new RuntimeException("routes"));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenThrow(new RuntimeException("metrics"));
        when(workoutEvaluationService.calculateTrainingEffect(any(), any())).thenThrow(new RuntimeException("effect"));

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getStatus()).isEqualTo("completed");
        // the metric/effect steps failed: the ride is stored, but not counted as a clean import
        assertThat(status.getImported()).isZero();
        assertThat(status.getFailed()).isEqualTo(1);
        verify(dataQualityService).assessAndSave(saved);
        verify(workoutActivityMatchingService).matchImported(saved);
    }

    @Test
    void importWithoutOptionalServicesSkipsTheirSteps() {
        syncService = newSyncService(new ActivityImportPipeline(metricRegistry, metricPersistenceService,
                workoutEvaluationService, trainingEffectRepository, heatmapService,
                null, null, null, null));
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getImported()).isEqualTo(1);
        verify(workoutEvaluationService).calculateTrainingEffect(any(), any());
    }

    @Test
    void completeActivityMissingDerivedDataIsRederivedWithoutRefetching() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity existing = savedRide().toBuilder().timeStream(new int[]{0, 1}).heartrateStream(new int[]{120, 121}).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any()))
                .thenReturn(List.of(Activity.builder().externalId("900").build()));
        when(activityRepository.findSyncedRide("900", "strava")).thenReturn(Optional.of(new ActivityRepository.SyncedRide(existing, false, false)));
        when(activityRepository.findByExternalIdAndSource("900", "strava")).thenReturn(Optional.of(existing));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getImported()).isEqualTo(1);
        verify(syncDataSource, never()).fetchActivityWithStreams(any(), anyString());
        verify(heatmapService, never()).invalidate(any());
        verify(routeMatchingService, never()).matchActivity(any());
        verify(metricRegistry).calculateAllActivityMetrics(existing, profile);
        verify(workoutEvaluationService).calculateTrainingEffect(any(), any());
        verify(workoutActivityMatchingService).matchImported(existing);
    }

    @Test
    void rateLimitMidImportStillRebuildsDailyMetricsForWhatWasImported() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        Activity second = Activity.builder().externalId("901").source("strava").build();
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any()))
                .thenReturn(List.of(Activity.builder().externalId("900").build(), second));
        when(syncDataSource.fetchActivityWithStreams(any(), org.mockito.ArgumentMatchers.eq("901")))
                .thenThrow(new RateLimitException(Instant.now().plusSeconds(600), null));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = syncService.syncRecent();

        assertThat(status.getStatus()).isEqualTo("rate_limited");
        assertThat(status.getImported()).isEqualTo(1);
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void aFailedDailyMetricsRebuildFailsTheSyncInsteadOfCompletingIt() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());
        org.mockito.Mockito.doThrow(new RuntimeException("db down")).when(dailyMetricsService).recalculateAll();

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncRecent())
                .isInstanceOf(DailyMetricsRebuildException.class)
                .hasMessageContaining("db down");
        assertThat(syncService.getLastSyncStatus().getStatus()).isEqualTo("failed");
        assertThat(syncService.getLastSyncStatus().getImported()).isEqualTo(1);
        verify(personalRecordService, never()).detectNewRecords();
    }

    @Test
    void aFailedDailyMetricsRebuildAfterARateLimitIsReportedToo() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(
                Activity.builder().externalId("900").build(), Activity.builder().externalId("901").build()));
        when(syncDataSource.fetchActivityWithStreams(any(), org.mockito.ArgumentMatchers.eq("901")))
                .thenThrow(new RateLimitException(Instant.now().plusSeconds(600), null));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());
        org.mockito.Mockito.doThrow(new RuntimeException("db down")).when(dailyMetricsService).recalculateAll();

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncFull())
                .isInstanceOf(DailyMetricsRebuildException.class);
        assertThat(syncService.getLastSyncStatus().getStatus()).isEqualTo("failed");
    }

    private Activity listed(String id) {
        return Activity.builder().externalId(id).source("strava").sportType("cycling").name("r" + id).build();
    }

    private void listing(List<Activity> page) {
        when(profileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder()
                .id(UUID.randomUUID()).stravaAthleteId(1L).build()));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(page);
    }

    @Test
    void fullSyncFlagsStoredRidesMissingFromACompleteListingAndRebuildsOnce() {
        listing(List.of(listed("1"), listed("2")));
        when(activityRepository.findExternalIdsBySource("strava")).thenReturn(List.of("1", "2", "3"));
        when(activityRepository.markDeletedOnSource("strava", List.of("3"))).thenReturn(1);

        syncService.syncFull();

        verify(activityRepository).markDeletedOnSource("strava", List.of("3"));
        verify(dailyMetricsService).recalculateAll();
        verify(personalRecordService).rebuildRecords(); // a record held by the hidden ride must go
        verify(heatmapService).reloadAsync();
    }

    @Test
    void fullSyncClearsTheFlagOfRidesBackOnStrava() {
        listing(List.of(listed("1")));
        when(activityRepository.findExternalIdsBySource("strava")).thenReturn(List.of("1"));
        when(activityRepository.clearDeletedOnSource(eq("strava"), any())).thenReturn(1);

        syncService.syncFull();

        verify(activityRepository).clearDeletedOnSource("strava", java.util.Set.of("1"));
        verify(dailyMetricsService).recalculateAll();
        verify(personalRecordService).rebuildRecords();
    }

    @Test
    void fullSyncFlagsNothingWhenTheListingIsPartial() {
        listing(List.of(listed("1")));
        when(syncDataSource.fetchActivitiesPage(any(), eq(2), any())).thenThrow(new IllegalStateException("boom"));
        List<Activity> full = new java.util.ArrayList<>();
        for (int i = 0; i < 200; i++) full.add(listed("x" + i));
        when(syncDataSource.fetchActivitiesPage(any(), eq(1), any())).thenReturn(full);

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncFull())
                .isInstanceOf(IllegalStateException.class);

        verify(activityRepository, never()).markDeletedOnSource(anyString(), any());
    }

    @Test
    void fullSyncFlagsNothingWhenTheListingHoldsUnderHalfOfTheStoredRides() {
        listing(List.of(listed("1")));
        when(activityRepository.findExternalIdsBySource("strava")).thenReturn(List.of("1", "2", "3"));

        syncService.syncFull();

        verify(activityRepository, never()).markDeletedOnSource(anyString(), any());
    }
}
