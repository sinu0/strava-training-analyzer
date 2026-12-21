package pl.strava.analizator.application;

import java.time.Instant;
import java.util.List;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

@Component
@RequiredArgsConstructor
public class ProcessingJobRecoveryService {

    private static final Logger log = LoggerFactory.getLogger(ProcessingJobRecoveryService.class);
    private static final List<String> JOB_TYPES = List.of("IMPORT", "RECALCULATION", "FORM_MODEL");

    private final ProcessingJobRepository jobRepository;
    private final DailyMetricsService dailyMetricsService;

    @PostConstruct
    public void recoverInterruptedJobs() {
        JOB_TYPES.forEach(jobType -> jobRepository.findActive(jobType).ifPresent(this::markInterrupted));
    }

    private void markInterrupted(ProcessingJob job) {
        Instant now = Instant.now();
        // imports are idempotent (unique external_id + source): resume them instead of dropping a FULL run or backfill
        boolean resume = "IMPORT".equals(job.getJobType());
        jobRepository.save(job.toBuilder()
                .status(resume ? "RETRYABLE" : "FAILED")
                .errorMessage("Job interrupted by application restart; it can be safely retried")
                .retryAt(resume ? now : null)
                .completedAt(now)
                .updatedAt(now)
                .build());
        log.warn("Recovered interrupted {} job {} from stage {}", job.getJobType(), job.getId(), job.getStage());
        // the daily rebuild deletes the derived rows first; a resumed import rebuilds them itself (ImportJobRunner),
        // a failed recalculation does not, so CTL, TSB and readiness stayed empty until a rerun or the night rollup
        if (!resume && SyncStage.UPDATE_DAILY.name().equals(job.getStage())) {
            Thread.ofVirtual().name("daily-rebuild-after-restart").start(() -> {
                try {
                    dailyMetricsService.recalculateAll();
                } catch (RuntimeException e) {
                    log.error("Daily rebuild after restart failed: {}", e.getMessage());
                }
            });
        }
    }
}
