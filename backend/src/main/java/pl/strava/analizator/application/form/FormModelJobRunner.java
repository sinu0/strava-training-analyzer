package pl.strava.analizator.application.form;

import java.time.Instant;
import java.util.UUID;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.ProcessingJobNotFoundException;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

@Service
@RequiredArgsConstructor
public class FormModelJobRunner {

    private static final int MAX_ERROR_LENGTH = 4000;

    private final ProcessingJobRepository jobRepository;
    private final FormModelTrainingService trainingService;

    @Async
    public void start(UUID jobId) {
        ProcessingJob current = jobRepository.findById(jobId)
                .orElseThrow(() -> new ProcessingJobNotFoundException("Processing job not found: " + jobId));
        jobRepository.save(current.toBuilder().status("RUNNING")
                .attempt(current.getAttempt() + 1).startedAt(Instant.now()).updatedAt(Instant.now()).build());
        try {
            trainingService.train(stage -> updateStage(jobId, stage));
            update(jobId, "COMPLETE", "COMPLETED", null);
        } catch (Exception exception) {
            String message = exception.getMessage() != null ? exception.getMessage() : "Unknown form model error";
            update(jobId, null, "FAILED", message.length() <= MAX_ERROR_LENGTH ? message : message.substring(0, MAX_ERROR_LENGTH));
        }
    }

    private void updateStage(UUID jobId, String stage) {
        jobRepository.findById(jobId).ifPresent(job -> jobRepository.save(job.toBuilder()
                .stage(stage).updatedAt(Instant.now()).build()));
    }

    private void update(UUID jobId, String stage, String status, String errorMessage) {
        jobRepository.findById(jobId).ifPresent(job -> jobRepository.save(job.toBuilder()
                .stage(stage != null ? stage : job.getStage())
                .status(status)
                .errorMessage(errorMessage)
                .completedAt(Instant.now())
                .updatedAt(Instant.now())
                .build()));
    }
}
