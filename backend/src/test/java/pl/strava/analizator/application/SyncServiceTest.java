package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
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

import pl.strava.analizator.application.ai.AiActivityNoteService;
import pl.strava.analizator.application.heatmap.HeatmapService;
import pl.strava.analizator.domain.metrics.LapMetricsService;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.model.SyncState;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.domain.port.SyncStateRepository;
@ExtendWith(MockitoExtension.class)
class SyncServiceTest {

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
    @Mock private DailySummaryRepository dailySummaryRepository;
    @Mock private AiActivityNoteService aiActivityNoteService;
    @Mock private AutoSyncConfigPort autoSyncConfigPort;
    @Mock private ActivityDataQualityService dataQualityService;
    @Mock private PersonalRecordService personalRecordService;
    @Mock private SegmentAnalysisService segmentAnalysisService;
    @Mock private RouteMatchingService routeMatchingService;
    @Mock private WorkoutActivityMatchingService workoutActivityMatchingService;

    private SyncStatusTracker statusTracker;
    private SyncService syncService;

    @BeforeEach
    void setUp() {
        statusTracker = new SyncStatusTracker(syncStateRepository);
        syncService = newSyncService(new ActivityImportPipeline(metricRegistry, metricPersistenceService,
                workoutEvaluationService, trainingEffectRepository, dailySummaryRepository, heatmapService,
                aiActivityNoteService, dataQualityService, segmentAnalysisService, routeMatchingService,
                workoutActivityMatchingService));
        lenient().when(syncStateRepository.findFirst()).thenReturn(Optional.empty());
        lenient().when(lapMetricsService.enrichLaps(any(), any()))
                .thenAnswer(i -> ((Activity) i.getArgument(0)).getLaps());
    }

    private SyncService newSyncService(ActivityImportPipeline pipeline) {
        return new SyncService(profileRepository, activityRepository, activityMetricRepository,
                dailyMetricsService, syncDataSource, statusTracker, lapMetricsService,
                trainingEffectRepository, autoSyncConfigPort, personalRecordService, pipeline);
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
        when(activityRepository.existsByExternalIdAndSource("99", "strava")).thenReturn(false);
        when(syncDataSource.fetchActivityWithStreams(any(), anyString())).thenReturn(fullActivity);
        when(activityRepository.save(any())).thenReturn(savedActivity);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.status()).isEqualTo("completed");
        assertThat(status.imported()).isEqualTo(1);
        verify(activityRepository).save(any());
        verify(dailyMetricsService).recalculateAll();
        verify(heatmapService).invalidate(savedActivity.getId());
        verify(heatmapService).refreshAsync();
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
    void transientDetailFailureFailsTheSyncInsteadOfCompletingIt() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity summary = Activity.builder().externalId("A").source("strava").sportType("cycling").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary));
        when(activityRepository.existsByExternalIdAndSource("A", "strava")).thenReturn(false);
        when(syncDataSource.fetchActivityWithStreams(any(), anyString()))
                .thenThrow(new TransientSourceException("Strava 503", null));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncRecent())
                .isInstanceOf(TransientSourceException.class);
        assertThat(syncService.getLastSyncStatus().status()).isEqualTo("failed");
    }

    @Test
    void transientDetailFailureStopsFullSyncToo() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity summary = Activity.builder().externalId("A").source("strava").sportType("cycling").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any())).thenReturn(List.of(summary));
        when(activityRepository.existsByExternalIdAndSource("A", "strava")).thenReturn(false);
        when(syncDataSource.fetchActivityWithStreams(any(), anyString()))
                .thenThrow(new TransientSourceException("Strava 503", null));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> syncService.syncFull())
                .isInstanceOf(TransientSourceException.class);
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
        when(activityRepository.existsByExternalIdAndSource("99", "strava")).thenReturn(true);

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.status()).isEqualTo("completed");
        assertThat(status.imported()).isEqualTo(0);
        assertThat(status.skipped()).isEqualTo(1);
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
        when(activityRepository.existsByExternalIdAndSource("100", "strava")).thenReturn(true);
        when(activityRepository.findByExternalIdAndSource("100", "strava")).thenReturn(Optional.of(partial));
        when(syncDataSource.fetchActivityWithStreams(profile, "100")).thenReturn(repaired);
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.imported()).isEqualTo(1);
        verify(activityRepository).save(argThat(activity -> existingId.equals(activity.getId())
                && activity.getTimeStream() != null));
        verify(metricRegistry).calculateAllActivityMetrics(any(), any());
    }

    @Test
    void syncStatusReturnsIdle() {
        assertThat(syncService.getLastSyncStatus().status()).isEqualTo("idle");
    }

    @Test
    void recalculateAllActivityMetrics_recalculatesMetricsForAllActivities() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .build();

        UUID id1 = UUID.randomUUID();
        UUID id2 = UUID.randomUUID();
        Activity activity1 = Activity.builder().id(id1).externalId("501").source("strava").build();
        Activity activity2 = Activity.builder().id(id2).externalId("502").source("strava").build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findAll()).thenReturn(List.of(activity1, activity2));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        syncService.recalculateAllActivityMetrics();

        verify(metricRegistry).calculateAllActivityMetrics(activity1, profile);
        verify(metricRegistry).calculateAllActivityMetrics(activity2, profile);
    }

    @Test
    void recalculateAllActivityMetricsAlsoRefreshesTheTrainingEffect() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).ftpWatts((short) 250).build();
        Activity activity = Activity.builder().id(UUID.randomUUID()).externalId("701").source("strava")
                .startedAt(OffsetDateTime.parse("2026-09-01T08:00:00Z")).build();
        var effect = pl.strava.analizator.domain.model.ActivityTrainingEffect.builder().activityId(activity.getId()).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findAll()).thenReturn(List.of(activity));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());
        when(workoutEvaluationService.calculateTrainingEffect(any(), any(), any())).thenReturn(effect);

        syncService.recalculateAllActivityMetrics();

        verify(trainingEffectRepository).save(effect);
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
            assertThat(status.status()).isEqualTo("in_progress");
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
        when(activityRepository.existsByExternalIdAndSource(saved.getExternalId(), "strava")).thenReturn(false);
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
        when(workoutEvaluationService.calculateTrainingEffect(any(), any(), any())).thenReturn(effect);
        List<SyncService.SyncStage> stages = new java.util.ArrayList<>();

        syncService.syncRecent(stages::add);

        var order = org.mockito.Mockito.inOrder(heatmapService, segmentAnalysisService, routeMatchingService,
                metricPersistenceService, trainingEffectRepository, dataQualityService, aiActivityNoteService,
                workoutActivityMatchingService, dailyMetricsService, personalRecordService);
        order.verify(heatmapService).invalidate(saved.getId());
        order.verify(heatmapService).refreshAsync();
        order.verify(segmentAnalysisService).importActivity(any(), any(), any());
        order.verify(routeMatchingService).matchActivity(saved);
        order.verify(metricPersistenceService).saveActivityMetrics(any(), any());
        order.verify(trainingEffectRepository).save(effect);
        order.verify(dataQualityService).assessAndSave(saved);
        order.verify(aiActivityNoteService).enqueueNoteGeneration(saved.getId());
        order.verify(workoutActivityMatchingService).matchImported(saved);
        order.verify(dailyMetricsService).recalculateAll();
        order.verify(personalRecordService).detectNewRecords();
        assertThat(stages).containsExactly(
                SyncService.SyncStage.FETCH_SUMMARY, SyncService.SyncStage.FETCH_DETAIL,
                SyncService.SyncStage.STORE_ACTIVITY, SyncService.SyncStage.CALCULATE_METRICS,
                SyncService.SyncStage.DERIVE_INSIGHTS, SyncService.SyncStage.UPDATE_DAILY,
                SyncService.SyncStage.DERIVE_INSIGHTS, SyncService.SyncStage.COMPLETE);
    }

    @Test
    void oneFailingPostStoreStepDoesNotStopTheOthers() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        org.mockito.Mockito.doThrow(new RuntimeException("tiles")).when(heatmapService).invalidate(any());
        when(segmentAnalysisService.importActivity(any(), any(), any())).thenThrow(new RuntimeException("segments"));
        when(routeMatchingService.matchActivity(any())).thenThrow(new RuntimeException("routes"));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenThrow(new RuntimeException("metrics"));
        when(workoutEvaluationService.calculateTrainingEffect(any(), any(), any())).thenThrow(new RuntimeException("effect"));
        org.mockito.Mockito.doThrow(new RuntimeException("ai")).when(aiActivityNoteService).enqueueNoteGeneration(any());

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.status()).isEqualTo("completed");
        assertThat(status.imported()).isEqualTo(1);
        verify(dataQualityService).assessAndSave(saved);
        verify(workoutActivityMatchingService).matchImported(saved);
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void importWithoutOptionalServicesSkipsTheirSteps() {
        syncService = newSyncService(new ActivityImportPipeline(metricRegistry, metricPersistenceService,
                workoutEvaluationService, trainingEffectRepository, dailySummaryRepository, heatmapService,
                null, null, null, null, null));
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.imported()).isEqualTo(1);
        verify(aiActivityNoteService, never()).enqueueNoteGeneration(any());
        verify(workoutEvaluationService).calculateTrainingEffect(any(), any(), any());
    }

    @Test
    void completeActivityMissingDerivedDataIsRederivedWithoutRefetching() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity existing = savedRide().toBuilder().timeStream(new int[]{0, 1}).heartrateStream(new int[]{120, 121}).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any()))
                .thenReturn(List.of(Activity.builder().externalId("900").build()));
        when(activityRepository.existsByExternalIdAndSource("900", "strava")).thenReturn(true);
        when(activityRepository.findByExternalIdAndSource("900", "strava")).thenReturn(Optional.of(existing));
        when(activityMetricRepository.findAllByActivityId(existing.getId())).thenReturn(List.of());
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.imported()).isEqualTo(1);
        verify(syncDataSource, never()).fetchActivityWithStreams(any(), anyString());
        verify(heatmapService, never()).invalidate(any());
        verify(routeMatchingService, never()).matchActivity(any());
        verify(metricRegistry).calculateAllActivityMetrics(existing, profile);
        verify(workoutEvaluationService).calculateTrainingEffect(any(), any(), any());
        verify(workoutActivityMatchingService).matchImported(existing);
    }

    @Test
    void rateLimitMidImportStillRebuildsDailyMetricsForWhatWasImported() {
        Activity saved = savedRide();
        stubNewActivityImport(saved);
        Activity second = Activity.builder().externalId("901").source("strava").build();
        when(syncDataSource.fetchActivitiesPage(any(), anyInt(), any()))
                .thenReturn(List.of(Activity.builder().externalId("900").build(), second));
        when(activityRepository.existsByExternalIdAndSource("901", "strava")).thenReturn(false);
        when(syncDataSource.fetchActivityWithStreams(any(), org.mockito.ArgumentMatchers.eq("901")))
                .thenThrow(new RateLimitException(Instant.now().plusSeconds(600), null));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncService.SyncStatus status = syncService.syncRecent();

        assertThat(status.status()).isEqualTo("rate_limited");
        assertThat(status.imported()).isEqualTo(1);
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void recalculationContinuesAfterOneActivityFails() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).build();
        Activity bad = Activity.builder().id(UUID.randomUUID()).externalId("1").build();
        Activity good = Activity.builder().id(UUID.randomUUID()).externalId("2").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        when(activityRepository.findAll()).thenReturn(List.of(bad, good));
        when(metricRegistry.calculateAllActivityMetrics(bad, profile)).thenThrow(new RuntimeException("broken"));
        when(metricRegistry.calculateAllActivityMetrics(good, profile)).thenReturn(Map.of("np", org.mockito.Mockito.mock(MetricResult.class)));

        syncService.recalculateAllActivityMetrics();

        verify(metricPersistenceService).saveActivityMetrics(org.mockito.ArgumentMatchers.eq(good.getId()), any());
    }
}
