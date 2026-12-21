package pl.strava.analizator.application;

import pl.strava.analizator.segments.application.SegmentAnalysisService;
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
import pl.strava.analizator.application.ai.AiActivityNoteService;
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
class StravaRepairServiceTest {

    @Mock private AthleteProfileRepository profileRepository;
    @Mock private ActivityRepository activityRepository;
    @Mock private MetricRegistry metricRegistry;
    @Mock private MetricPersistenceService metricPersistenceService;
    @Mock private DailyMetricsService dailyMetricsService;
    @Mock private SyncDataSource syncDataSource;
    @Mock private SyncStateRepository syncStateRepository;
    @Mock private HeatmapService heatmapService;
    @Mock private LapMetricsService lapMetricsService;
    @Mock private WorkoutEvaluationService workoutEvaluationService;
    @Mock private ActivityTrainingEffectRepository trainingEffectRepository;
    @Mock private AiActivityNoteService aiActivityNoteService;
    @Mock private ActivityDataQualityService dataQualityService;
    @Mock private SegmentAnalysisService segmentAnalysisService;
    @Mock private RouteMatchingService routeMatchingService;
    @Mock private WorkoutActivityMatchingService workoutActivityMatchingService;
    @Mock private pl.strava.analizator.quality.application.SensorQualityService sensorQualityService;

    private SyncStatusTracker statusTracker;
    private StravaRepairService repairService;

    @BeforeEach
    void setUp() {
        statusTracker = new SyncStatusTracker(syncStateRepository);
        repairService = new StravaRepairService(profileRepository, activityRepository, syncDataSource,
                lapMetricsService, dailyMetricsService, statusTracker,
                new ActivityImportPipeline(metricRegistry, metricPersistenceService, workoutEvaluationService,
                        trainingEffectRepository, heatmapService, aiActivityNoteService,
                        dataQualityService, segmentAnalysisService, routeMatchingService,
                        workoutActivityMatchingService), sensorQualityService,
                new FtpHistoryService(org.mockito.Mockito.mock(pl.strava.analizator.domain.port.FtpHistoryRepository.class), java.time.Clock.systemUTC()));
        lenient().when(syncStateRepository.findFirst()).thenReturn(Optional.empty());
        lenient().when(lapMetricsService.enrichLaps(any(), any()))
                .thenAnswer(i -> ((Activity) i.getArgument(0)).getLaps());
    }

    private Activity savedRide() {
        return Activity.builder().id(UUID.randomUUID()).externalId("900").source("strava")
                .startedAt(OffsetDateTime.parse("2026-09-01T08:00:00Z")).build();
    }

    @Test
    void syncActivityPhotosUpdatesExistingStravaActivities() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .name("Test Athlete")
                .build();

        Activity existingActivity = Activity.builder()
                .id(UUID.randomUUID())
                .externalId("99")
                .source("strava")
                .sportType("cycling")
                .name("Photo Ride")
                .photoUrls(null)
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(existingActivity);
        when(syncDataSource.fetchActivityPhotoUrls(profile, "99"))
                .thenReturn(List.of("https://example.com/photo-1.jpg", "https://example.com/photo-2.jpg"));
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        SyncStatus status = repairService.syncActivityPhotos(stage -> { });

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(1);
        assertThat(status.getSkipped()).isEqualTo(0);
        verify(activityRepository).save(argThat(activity ->
                activity.getPhotoUrls().equals(List.of("https://example.com/photo-1.jpg", "https://example.com/photo-2.jpg"))));
    }

    @Test
    void syncActivityPhotosWaitsForTheRunLock() throws Exception {
        when(profileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder()
                .id(UUID.randomUUID()).stravaAthleteId(123L).build()));
        givenStravaRides();
        java.util.concurrent.CompletableFuture<SyncStatus> run;
        synchronized (statusTracker.runLock()) {
            run = java.util.concurrent.CompletableFuture.supplyAsync(() -> repairService.syncActivityPhotos(stage -> { }));
            Thread.sleep(300);
            assertThat(run).isNotDone();
        }
        assertThat(run.get(5, java.util.concurrent.TimeUnit.SECONDS).getStatus()).isEqualTo("completed");
    }

    @Test
    void resyncStreams_updatesElevationAndPolylineWhenMissing() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .name("Test Athlete")
                .build();

        // Activity has streams and laps but is missing elevation and polyline (old import)
        Activity existingActivity = Activity.builder()
                .id(UUID.randomUUID())
                .externalId("101")
                .source("strava")
                .sportType("cycling")
                .name("Old Outdoor Ride")
                .latStream(new double[]{50.0, 50.1})
                .lngStream(new double[]{20.0, 20.1})
                .laps(List.of())
                .elevationGainM(null)       // missing — needs resync
                .summaryPolyline(null)      // missing — needs resync
                .build();

        Activity freshActivity = Activity.builder()
                .externalId("101")
                .source("strava")
                .sportType("cycling")
                .name("Old Outdoor Ride")
                .latStream(new double[]{50.0, 50.1})
                .lngStream(new double[]{20.0, 20.1})
                .laps(List.of())
                .elevationGainM(BigDecimal.valueOf(250))
                .elevationLossM(BigDecimal.valueOf(240))
                .summaryPolyline("encodedpolyline123")
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(existingActivity);
        when(syncDataSource.fetchActivityWithStreams(any(), anyString())).thenReturn(freshActivity);
        when(activityRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        SyncStatus status = repairService.resyncStreams(stage -> { });

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(1);
        verify(activityRepository).save(argThat(saved ->
                BigDecimal.valueOf(250).compareTo(saved.getElevationGainM()) == 0
                        && "encodedpolyline123".equals(saved.getSummaryPolyline())));
        verify(heatmapService).invalidate(existingActivity.getId());
        verify(heatmapService).refreshAsync();
        // stored streams survive a fetch without them; metrics and the daily load are rebuilt
        verify(activityRepository).save(argThat(saved -> saved.getLatStream() != null && saved.getLatStream().length == 2));
        verify(metricRegistry).calculateAllActivityMetrics(any(), any());
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void resyncStreams_skipsActivitiesWithAllFieldsPresent() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .name("Test Athlete")
                .build();

        // Activity already has all required fields — should be skipped
        Activity completeActivity = Activity.builder()
                .id(UUID.randomUUID())
                .externalId("202")
                .source("strava")
                .sportType("cycling")
                .name("Complete Ride")
                .latStream(new double[]{50.0, 50.1})
                .lngStream(new double[]{20.0, 20.1})
                .altitudeStream(new double[]{100.0, 101.0})
                .timeStream(new int[]{0, 1})
                .heartrateStream(new int[]{130, 132})
                .distanceStream(new double[]{0, 8.2})
                .powerStream(null)
                .laps(List.of())
                .elevationGainM(BigDecimal.valueOf(100))
                .summaryPolyline("alreadypresent")
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(completeActivity);

        SyncStatus status = repairService.resyncStreams(stage -> { });

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getSkipped()).isEqualTo(1);
        verify(syncDataSource, never()).fetchActivityWithStreams(any(), anyString());
        verify(activityRepository, never()).save(any());
    }

    @Test
    void resyncStreams_updatesStreamsForActivitiesMissingThem() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .stravaAthleteId(123L)
                .name("Test Athlete")
                .build();

        Activity existingActivity = Activity.builder()
                .id(UUID.randomUUID())
                .externalId("303")
                .source("strava")
                .sportType("cycling")
                .name("No-Stream Ride")
                .latStream(null)            // missing streams — needs resync
                .laps(null)
                .elevationGainM(BigDecimal.valueOf(50))
                .summaryPolyline("poly")
                .build();

        Activity freshActivity = Activity.builder()
                .externalId("303")
                .source("strava")
                .latStream(new double[]{51.0, 51.1})
                .lngStream(new double[]{21.0, 21.1})
                .laps(List.of())
                .elevationGainM(BigDecimal.valueOf(50))
                .summaryPolyline("poly")
                .build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(existingActivity);
        when(syncDataSource.fetchActivityWithStreams(any(), anyString())).thenReturn(freshActivity);
        when(activityRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        SyncStatus status = repairService.resyncStreams(stage -> { });

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(1);
        verify(activityRepository).save(argThat(saved -> saved.getLatStream() != null));
        // a ride imported without streams was judged MISSING: restored streams are checked again
        verify(sensorQualityService).reassess(argThat(saved -> saved.getLatStream() != null));
    }

    @Test
    void aRateLimitedStreamResyncRebuildsTheDailyMetricsOfTheRidesAlreadyRepaired() {
        // the resumed run skips those rides, so nothing would rebuild their load later
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity repaired = savedRide().toBuilder().externalId("601").build();
        Activity waiting = savedRide().toBuilder().externalId("602").build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(repaired, waiting);
        when(syncDataSource.fetchActivityWithStreams(any(), eq("601"))).thenReturn(repaired);
        when(syncDataSource.fetchActivityWithStreams(any(), eq("602")))
                .thenThrow(new RateLimitException(java.time.Instant.now().plusSeconds(900), null));

        SyncStatus status = repairService.resyncStreams(stage -> { });

        assertThat(status.getStatus()).isEqualTo("rate_limited");
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void aPerActivityExceptionCountsAsFailedNotSkipped() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID()).stravaAthleteId(123L).ftpWatts((short) 280).build();
        Activity broken = Activity.builder().id(UUID.randomUUID()).externalId("501").source("strava")
                .startedAt(OffsetDateTime.parse("2026-09-01T08:00:00Z")).build();
        Activity ok = Activity.builder().id(UUID.randomUUID()).externalId("502").source("strava")
                .startedAt(OffsetDateTime.parse("2026-09-02T08:00:00Z")).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(broken, ok);
        when(syncDataSource.fetchActivityMetadata(profile, "501")).thenThrow(new IllegalStateException("boom"));
        when(syncDataSource.fetchActivityMetadata(profile, "502")).thenReturn(Activity.builder().externalId("502").build());
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        SyncStatus status = repairService.resyncActivityMetadata(stage -> { });

        assertThat(status.getFailed()).isEqualTo(1);
        assertThat(status.getImported()).isEqualTo(1);
        assertThat(status.getSkipped()).isEqualTo(0);
    }

    @Test
    void resyncPowerProvenanceFetchesOnlyUnknownValuesWithoutGuessing() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(UUID.randomUUID()).stravaAthleteId(123L).ftpWatts((short) 280).build();
        UUID unknownId = UUID.randomUUID();
        Activity unknown = Activity.builder()
                .id(unknownId).externalId("401").source("strava").deviceWatts(null)
                .avgPowerW((short) 210)
                .startedAt(OffsetDateTime.parse("2026-09-01T08:00:00Z")).build();
        Activity alreadyKnown = Activity.builder()
                .id(UUID.randomUUID()).externalId("402").source("strava").deviceWatts(false)
                .startedAt(OffsetDateTime.parse("2026-09-02T08:00:00Z")).build();
        Activity freshMetadata = Activity.builder().externalId("401").deviceWatts(true).build();

        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(unknown, alreadyKnown);
        when(syncDataSource.fetchActivityMetadata(profile, "401")).thenReturn(freshMetadata);
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        SyncStatus status = repairService.resyncPowerProvenance(stage -> { });

        assertThat(status.getStatus()).isEqualTo("completed");
        assertThat(status.getImported()).isEqualTo(1);
        assertThat(status.getSkipped()).isEqualTo(1);
        verify(syncDataSource).fetchActivityMetadata(profile, "401");
        verify(syncDataSource, never()).fetchActivityMetadata(profile, "402");
        verify(activityRepository).save(argThat(saved -> unknownId.equals(saved.getId())
                && Boolean.TRUE.equals(saved.getDeviceWatts())));
        verify(dailyMetricsService).recalculateAll();
    }

    @Test
    void resyncPowerProvenanceRecomputesMetricsAndTrainingEffectOfUpdatedRides() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity unknown = savedRide().toBuilder().externalId("401").avgPowerW((short) 200).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(unknown);
        when(syncDataSource.fetchActivityMetadata(profile, "401"))
                .thenReturn(Activity.builder().deviceWatts(true).build());
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenThrow(new RuntimeException("metrics"));

        SyncStatus status = repairService.resyncPowerProvenance(stage -> { });

        assertThat(status.getImported()).isEqualTo(1);
        verify(workoutEvaluationService).calculateTrainingEffect(any(), any());
        verify(dataQualityService, never()).assessAndSave(any());
        verify(aiActivityNoteService, never()).enqueueNoteGeneration(any());
    }

    @Test
    void aRepairWaitsWhileASyncHoldsTheRunLock() throws Exception {
        when(profileRepository.findFirst()).thenReturn(Optional.of(AthleteProfile.builder().id(UUID.randomUUID()).build()));
        givenStravaRides();
        Thread repair;
        synchronized (statusTracker.runLock()) {
            repair = new Thread(() -> repairService.resyncStreams(stage -> { }));
            repair.start();
            repair.join(300);
            assertThat(repair.isAlive()).isTrue();
            verify(activityRepository, never()).findIdsBySource(anyString());
        }
        repair.join(5_000);
        assertThat(statusTracker.current().getStatus()).isEqualTo("completed");
    }

    @Test
    void aFailedDailyMetricsRebuildFailsThePowerProvenanceRun() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).stravaAthleteId(123L).build();
        Activity unknown = savedRide().toBuilder().externalId("401").avgPowerW((short) 200).build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(profile));
        givenStravaRides(unknown);
        when(syncDataSource.fetchActivityMetadata(profile, "401")).thenReturn(Activity.builder().deviceWatts(true).build());
        when(activityRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());
        org.mockito.Mockito.doThrow(new RuntimeException("db down")).when(dailyMetricsService).recalculateAll();

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> repairService.resyncPowerProvenance(stage -> { }))
                .isInstanceOf(DailyMetricsRebuildException.class);
        assertThat(statusTracker.current().getStatus()).isEqualTo("failed");
        assertThat(statusTracker.current().getImported()).isEqualTo(1);
    }

    private void givenStravaRides(Activity... rides) {
        when(activityRepository.findIdsBySource("strava")).thenReturn(java.util.Arrays.stream(rides).map(Activity::getId).toList());
        for (Activity ride : rides) {
            lenient().when(activityRepository.findById(ride.getId())).thenReturn(Optional.of(ride));
        }
    }
}

