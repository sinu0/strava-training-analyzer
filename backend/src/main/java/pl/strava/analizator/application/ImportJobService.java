package pl.strava.analizator.application;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.i18n.Lang;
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

        ImportMode mode = ImportMode.parse(requestedMode);
        Instant now = Instant.now();
        ProcessingJob job;
        try {
            job = jobRepository.save(ProcessingJob.builder()
                    .jobType("IMPORT")
                    .mode(mode.name())
                    .stage(mode.getInitialStage().name())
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
            throw new IllegalStateException(Lang.of("Ponowić można tylko import. Uruchom nowe zadanie.", "Only an import can be retried. Start a new job instead."));
        }
        if (!"FAILED".equals(current.getStatus()) && !"RETRYABLE".equals(current.getStatus())) {
            throw new IllegalStateException(Lang.of("Ponowić można tylko nieudane zadanie.", "Only a failed job can be retried."));
        }
        if (jobRepository.existsActive(current.getJobType())) {
            throw new IllegalStateException(Lang.of("Inny import już trwa.", "Another import is already running."));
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
}
