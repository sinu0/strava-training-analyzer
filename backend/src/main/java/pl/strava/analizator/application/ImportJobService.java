package pl.strava.analizator.application;

import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

@Service
@RequiredArgsConstructor
public class ImportJobService {

    private final ProcessingJobRepository jobRepository;
    private final ImportJobRunner jobRunner;

    public synchronized ProcessingJob create(String requestedMode) {
        ProcessingJob unfinished = jobRepository.findUnfinished("IMPORT").orElse(null);
        if (unfinished != null) {
            return unfinished;
        }

        String mode = normalizeMode(requestedMode);
        Instant now = Instant.now();
        ProcessingJob job;
        try {
            job = jobRepository.save(ProcessingJob.builder()
                    .jobType("IMPORT")
                    .mode(mode)
                    .stage(initialStage(mode).name())
                    .status("QUEUED")
                    .attempt(0)
                    .createdAt(now)
                    .updatedAt(now)
                    .build());
        } catch (DataIntegrityViolationException race) {
            return jobRepository.findUnfinished("IMPORT").orElseThrow(() -> race);
        }
        jobRunner.start(job.getId());
        return job;
    }

    public ProcessingJob get(UUID id) {
        return jobRepository.findById(id)
                .orElseThrow(() -> new ProcessingJobNotFoundException("Processing job not found: " + id));
    }

    public Optional<ProcessingJob> latest() {
        return jobRepository.findLatest();
    }

    public synchronized ProcessingJob retry(UUID id) {
        ProcessingJob current = get(id);
        if (!"IMPORT".equals(current.getJobType())) {
            throw new IllegalStateException("Only import jobs can be retried here; start a new job instead");
        }
        if (!"FAILED".equals(current.getStatus()) && !"RETRYABLE".equals(current.getStatus())) {
            throw new IllegalStateException("Only failed or retryable jobs can be retried");
        }
        if (jobRepository.existsActive(current.getJobType())) {
            throw new IllegalStateException("Another import job is already running");
        }

        ProcessingJob queued = jobRepository.save(current.toBuilder()
                .status("QUEUED")
                .errorMessage(null)
                .completedAt(null)
                .retryAt(null)
                .updatedAt(Instant.now())
                .build());
        jobRunner.start(queued.getId());
        return queued;
    }

    public synchronized int retryDueJobs() {
        if (jobRepository.existsActive("IMPORT")) {
            return 0;
        }
        ProcessingJob due = jobRepository.findFirstRetryableDue("IMPORT", Instant.now()).orElse(null);
        if (due == null) {
            return 0;
        }
        ProcessingJob queued = jobRepository.save(due.toBuilder()
                .status("QUEUED")
                .errorMessage(null)
                .completedAt(null)
                .retryAt(null)
                .updatedAt(Instant.now())
                .build());
        jobRunner.start(queued.getId());
        return 1;
    }

    private String normalizeMode(String requestedMode) {
        String mode = requestedMode == null || requestedMode.isBlank()
                ? "RECENT"
                : requestedMode.trim().toUpperCase(Locale.ROOT);
        if (!"RECENT".equals(mode) && !"FULL".equals(mode) && !"POWER_PROVENANCE".equals(mode)
                && !"ACTIVITY_METADATA".equals(mode)) {
            throw new IllegalArgumentException("Import mode must be RECENT, FULL, POWER_PROVENANCE or ACTIVITY_METADATA");
        }
        return mode;
    }

    private SyncService.SyncStage initialStage(String mode) {
        return switch (mode) {
            case "POWER_PROVENANCE" -> SyncService.SyncStage.REFRESH_PROVENANCE;
            case "ACTIVITY_METADATA" -> SyncService.SyncStage.REFRESH_METADATA;
            default -> SyncService.SyncStage.FETCH_SUMMARY;
        };
    }
}
