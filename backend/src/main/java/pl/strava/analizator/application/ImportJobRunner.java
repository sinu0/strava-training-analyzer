package pl.strava.analizator.application;

import java.time.Instant;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.form.application.FormModelJobService;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

@Service
@RequiredArgsConstructor
public class ImportJobRunner {

    private static final Logger log = LoggerFactory.getLogger(ImportJobRunner.class);

    private final ProcessingJobRepository jobRepository;
    private final StravaSyncService syncService;
    private final StravaRepairService repairService;
    private final FormModelJobService formModelJobService;
    private final DailyMetricsService dailyMetricsService;
    private final pl.strava.analizator.quality.application.SensorQualityService sensorQualityService;
    private final pl.strava.analizator.gamification.application.GamificationService gamificationService;
    private final AnalysisBackfillService analysisBackfillService;

    @Async
    public void start(UUID jobId) {
        ProcessingJob job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ProcessingJobNotFoundException("Processing job not found: " + jobId));
        Instant now = Instant.now();
        // a run that broke off in the daily rebuild left the PMC without its rides, and the retry, finding every ride
        // already stored, imports nothing and so would never rebuild it
        boolean dailyRebuildBrokeOff = SyncStage.UPDATE_DAILY.name().equals(job.getStage());
        job = jobRepository.save(job.toBuilder()
                .status("RUNNING")
                .attempt(job.getAttempt() + 1)
                .startedAt(now)
                .completedAt(null)
                .retryAt(null)
                .errorMessage(null)
                .updatedAt(now)
                .build());

        try {
            SyncProgressListener progress = stage -> updateStage(jobId, stage);
            ImportMode mode = ImportMode.valueOf(job.getMode());
            // a waiting repair job absorbs auto-sync's RECENT request (unique unfinished job), so import new rides first
            SyncStatus recent = mode.isRepair() ? syncService.syncRecent(progress) : null;
            SyncStatus result = recent != null && "rate_limited".equals(recent.getStatus()) ? recent : run(mode, progress);
            // photos feed no calculation
            boolean ridesChanged = hasChanges(recent) || (mode != ImportMode.PHOTOS && hasChanges(result));
            if (dailyRebuildBrokeOff && !ridesChanged) {
                updateStage(jobId, SyncStage.UPDATE_DAILY);
                dailyMetricsService.recalculateAll();
            }
            boolean retryable = "rate_limited".equals(result.getStatus());
            Instant retryAt = retryable && result.getRateLimitResetsAt() != null
                    ? result.getRateLimitResetsAt()
                    : retryable ? Instant.now().plusSeconds(900) : null;
            updateTerminal(
                    jobId,
                    retryable ? "RETRYABLE" : "COMPLETED",
                    result.getFailed() > 0 ? result.getFailed() + " activities failed (see the log)" : null,
                    retryAt);
            if (ridesChanged) {
                assessSensors();
                refreshFormModel();
                evaluateBadges();
            }
            if (!retryable) {
                resumeFailedSteps();
            }
        } catch (TransientSourceException exception) {
            updateTerminal(jobId, "RETRYABLE", abbreviate(exception.getMessage()), Instant.now().plusSeconds(900));
        } catch (Exception exception) {
            updateTerminal(jobId, "FAILED", abbreviate(exception.getMessage()), null);
        }
    }

    private SyncStatus run(ImportMode mode, SyncProgressListener progress) {
        return switch (mode) {
            case RECENT -> syncService.syncRecent(progress);
            case FULL -> syncService.syncFull(progress);
            case POWER_PROVENANCE -> repairService.resyncPowerProvenance(progress);
            case ACTIVITY_METADATA -> repairService.resyncActivityMetadata(progress);
            case PHOTOS -> repairService.syncActivityPhotos(progress);
            case STREAMS -> repairService.resyncStreams(progress);
        };
    }

    private static boolean hasChanges(SyncStatus status) {
        return status != null && status.getImported() > 0;
    }

    /** A ride whose segment or route step failed counts as processed, so no later sync would run that step again. */
    private void resumeFailedSteps() {
        try {
            analysisBackfillService.resumeMissing();
        } catch (RuntimeException exception) {
            log.warn("Segment and route backfill not resumed after import: {}", exception.getMessage());
        }
    }

    /**
     * Sensor checks of new rides, with or without the ML sidecar: they ran only inside the ML job, so on a server
     * without ML a new ride was never checked and its sensors read as trusted.
     */
    private void assessSensors() {
        try {
            sensorQualityService.assessPending();
            sensorQualityService.refreshProposals();
        } catch (RuntimeException exception) {
            log.warn("Sensor quality of new rides not assessed: {}", exception.getMessage());
        }
    }

    private void evaluateBadges() {
        try {
            gamificationService.evaluateAll();
        } catch (RuntimeException exception) {
            log.warn("Badges not evaluated after import: {}", exception.getMessage());
        }
    }

    private void refreshFormModel() {
        try {
            formModelJobService.createIfEnabled();
        } catch (RuntimeException exception) {
            log.warn("Could not start form model refresh after import: {}", exception.getMessage());
        }
    }

    private void updateStage(UUID jobId, SyncStage stage) {
        jobRepository.findById(jobId).ifPresent(current -> jobRepository.save(current.toBuilder()
                .stage(stage.name())
                .updatedAt(Instant.now())
                .build()));
    }

    private void updateTerminal(UUID jobId, String status, String errorMessage, Instant retryAt) {
        jobRepository.findById(jobId).ifPresent(current -> jobRepository.save(current.toBuilder()
                .status(status)
                .errorMessage(errorMessage)
                .retryAt(retryAt)
                .completedAt(Instant.now())
                .updatedAt(Instant.now())
                .build()));
    }

    private String abbreviate(String message) {
        if (message == null || message.isBlank()) {
            return "Unknown import error";
        }
        return message.length() <= 4000 ? message : message.substring(0, 4000);
    }
}
