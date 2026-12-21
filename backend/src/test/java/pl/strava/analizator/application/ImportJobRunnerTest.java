package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.form.application.FormModelJobService;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

@ExtendWith(MockitoExtension.class)
class ImportJobRunnerTest {

    @Mock private ProcessingJobRepository jobRepository;
    @Mock private StravaSyncService syncService;
    @Mock private StravaRepairService repairService;
    @Mock private FormModelJobService formModelJobService;
    @Mock private DailyMetricsService dailyMetricsService;
    @Mock private pl.strava.analizator.quality.application.SensorQualityService sensorQualityService;
    @Mock private pl.strava.analizator.gamification.application.GamificationService gamificationService;
    @Mock private AnalysisBackfillService analysisBackfillService;

    private ImportJobRunner runner;
    private ProcessingJob current;
    private List<ProcessingJob> saved;

    @BeforeEach
    void setUp() {
        runner = new ImportJobRunner(jobRepository, syncService, repairService, formModelJobService, dailyMetricsService, sensorQualityService, gamificationService, analysisBackfillService);
        current = ProcessingJob.builder()
                .id(UUID.randomUUID())
                .jobType("IMPORT")
                .mode("RECENT")
                .stage("FETCH_SUMMARY")
                .status("QUEUED")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        saved = new ArrayList<>();
        when(jobRepository.findById(current.getId())).thenAnswer(invocation -> Optional.of(current));
        when(jobRepository.save(any())).thenAnswer(invocation -> {
            current = invocation.getArgument(0);
            saved.add(current);
            return current;
        });
    }

    @Test
    void runnerPersistsStagesAndCompletion() {
        when(syncService.syncRecent(any())).thenAnswer(invocation -> {
            SyncProgressListener listener = invocation.getArgument(0);
            listener.onStage(SyncStage.FETCH_DETAIL);
            listener.onStage(SyncStage.COMPLETE);
            return new SyncStatus("completed", Instant.now(), 1, 0, null);
        });

        runner.start(current.getId());

        assertThat(saved).extracting(ProcessingJob::getStage)
                .contains("FETCH_DETAIL", "COMPLETE");
        assertThat(current.getStatus()).isEqualTo("COMPLETED");
        assertThat(current.getAttempt()).isEqualTo(1);
    }

    @Test
    void aRepairJobImportsNewRidesBeforeTheRepair() {
        current = current.toBuilder().mode("ACTIVITY_METADATA").build();
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 2, 0, null));
        when(repairService.resyncActivityMetadata(any())).thenReturn(new SyncStatus("completed", Instant.now(), 0, 0, null));

        runner.start(current.getId());

        org.mockito.InOrder order = org.mockito.Mockito.inOrder(syncService, repairService);
        order.verify(syncService).syncRecent(any());
        order.verify(repairService).resyncActivityMetadata(any());
        assertThat(current.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void runnerDispatchesPowerProvenanceBackfill() {
        current = current.toBuilder().mode("POWER_PROVENANCE").stage("REFRESH_PROVENANCE").build();
        when(repairService.resyncPowerProvenance(any())).thenReturn(
                new SyncStatus("completed", Instant.now(), 7, 3, null));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void aStreamRepairRefreshesWhatDependsOnTheStreams() {
        current = current.toBuilder().mode("STREAMS").stage("REFRESH_STREAMS").build();
        when(repairService.resyncStreams(any())).thenReturn(new SyncStatus("completed", Instant.now(), 3, 0, null));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("COMPLETED");
        verify(sensorQualityService).assessPending();
        verify(formModelJobService).createIfEnabled();
    }

    @Test
    void aPhotoRepairDoesNotRefreshAnyCalculation() {
        current = current.toBuilder().mode("PHOTOS").stage("REFRESH_PHOTOS").build();
        when(repairService.syncActivityPhotos(any())).thenReturn(new SyncStatus("completed", Instant.now(), 3, 0, null));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("COMPLETED");
        verify(sensorQualityService, never()).assessPending();
        verify(formModelJobService, never()).createIfEnabled();
    }

    @Test
    void aFinishedImportResumesTheFailedSegmentAndRouteSteps() {
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 0, 5, null, 1));

        runner.start(current.getId());

        verify(analysisBackfillService).resumeMissing();
    }

    @Test
    void aFailingBackfillDoesNotFailTheImport() {
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 1, 0, null));
        org.mockito.Mockito.doThrow(new IllegalStateException("boom")).when(analysisBackfillService).resumeMissing();

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void runnerPersistsProviderResetAsAutomaticRetryTime() {
        Instant retryAt = Instant.now().plusSeconds(900);
        when(syncService.syncRecent(any())).thenReturn(
                new SyncStatus("rate_limited", Instant.now(), 99, 1, retryAt));

        runner.start(current.getId());

        verify(analysisBackfillService, never()).resumeMissing(); // it would spend the same API limit
        assertThat(current.getStatus()).isEqualTo("RETRYABLE");
        assertThat(current.getRetryAt()).isEqualTo(retryAt);
    }

    @Test
    void failedActivitiesAreRecordedOnTheCompletedJob() {
        when(syncService.syncRecent(any())).thenReturn(
                new SyncStatus("completed", Instant.now(), 2, 0, null, 3));

        runner.start(current.getId());

        assertThat(current.getErrorMessage()).contains("3 activities failed");
    }

    @Test
    void importWithNewRidesRefreshesFormModel() {
        when(syncService.syncRecent(any())).thenReturn(
                new SyncStatus("completed", Instant.now(), 2, 0, null));

        runner.start(current.getId());

        verify(formModelJobService).createIfEnabled();
    }

    @Test
    void importWithoutNewRidesKeepsFormModel() {
        when(syncService.syncRecent(any())).thenReturn(
                new SyncStatus("completed", Instant.now(), 0, 5, null));

        runner.start(current.getId());

        verify(formModelJobService, never()).createIfEnabled();
    }

    @Test
    void formModelRefreshFailureDoesNotFailImport() {
        when(syncService.syncRecent(any())).thenReturn(
                new SyncStatus("completed", Instant.now(), 2, 0, null));
        when(formModelJobService.createIfEnabled()).thenThrow(new IllegalStateException("sidecar down"));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void transientSourceFailureIsRetriedInsteadOfFailingTheJob() {
        when(syncService.syncRecent(any())).thenThrow(new TransientSourceException("Strava 503", null));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("RETRYABLE");
        assertThat(current.getRetryAt()).isAfter(Instant.now());
        assertThat(current.getErrorMessage()).contains("Strava 503");
    }

    @Test
    void aFailedDailyMetricsRebuildFailsTheJob() {
        when(syncService.syncRecent(any())).thenThrow(new DailyMetricsRebuildException(new RuntimeException("db down")));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("FAILED");
        assertThat(current.getErrorMessage()).contains("Daily metrics rebuild failed").contains("db down");
    }

    @Test
    void aRetryAfterABrokenDailyRebuildRebuildsTheDailyMetrics() {
        current = current.toBuilder().stage("UPDATE_DAILY").status("RETRYABLE").attempt(1).build();
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 0, 120, null));

        runner.start(current.getId());

        org.mockito.Mockito.verify(dailyMetricsService).recalculateAll();
        assertThat(current.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void anOrdinaryRunWithNothingNewDoesNotRebuild() {
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 0, 120, null));

        runner.start(current.getId());

        org.mockito.Mockito.verify(dailyMetricsService, org.mockito.Mockito.never()).recalculateAll();
    }

    @Test
    void newRidesAreCheckedForSensorQualityWithoutTheMlSidecar() {
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 2, 0, null));

        runner.start(current.getId());

        org.mockito.Mockito.verify(sensorQualityService).assessPending();
        org.mockito.Mockito.verify(sensorQualityService).refreshProposals();
    }

    @Test
    void badgesAreEvaluatedAfterAnImportWithNewRides() {
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 2, 0, null));

        runner.start(current.getId());

        org.mockito.Mockito.verify(gamificationService).evaluateAll();
    }

    @Test
    void aFailingBadgeEvaluationDoesNotFailTheImport() {
        when(syncService.syncRecent(any())).thenReturn(new SyncStatus("completed", Instant.now(), 2, 0, null));
        when(gamificationService.evaluateAll()).thenThrow(new IllegalStateException("boom"));

        runner.start(current.getId());

        assertThat(current.getStatus()).isEqualTo("COMPLETED");
    }
}
