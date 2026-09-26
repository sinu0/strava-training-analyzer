package pl.strava.analizator.application.form;

import java.time.Instant;
import java.util.Optional;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

/** Persistent background job that retrains the day-form model; one active job at a time. */
@Service
@RequiredArgsConstructor
public class FormModelJobService {

    public static final String JOB_TYPE = "FORM_MODEL";

    private final ProcessingJobRepository jobRepository;
    private final FormModelJobRunner jobRunner;
    private final FormModelTrainingService trainingService;

    public synchronized ProcessingJob create() {
        if (!trainingService.isEnabled()) {
            throw new FormModelDisabledException();
        }
        ProcessingJob active = jobRepository.findActive(JOB_TYPE).orElse(null);
        if (active != null) {
            return active;
        }
        Instant now = Instant.now();
        ProcessingJob job = jobRepository.save(ProcessingJob.builder()
                .jobType(JOB_TYPE).mode("ALL").stage("QUEUED")
                .status("QUEUED").createdAt(now).updatedAt(now).build());
        jobRunner.start(job.getId());
        return job;
    }

    /** Starts a retrain when the ML module is on; used after imports that brought new rides. */
    public Optional<ProcessingJob> createIfEnabled() {
        return trainingService.isEnabled() ? Optional.of(create()) : Optional.empty();
    }
}
