package pl.strava.analizator.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

/**
 * Weekly walk of the full Strava activity list: finds rides uploaded late (older than the recent sync's window)
 * and, as a complete listing, lets the sync flag rides deleted on Strava. Existing rides cost no detail calls.
 */
@Component
@RequiredArgsConstructor
public class WeeklyFullSyncScheduler {

    private static final Logger log = LoggerFactory.getLogger(WeeklyFullSyncScheduler.class);

    private final ImportJobService importJobService;
    private final ProcessingJobRepository jobRepository;
    private final AthleteProfileRepository profileRepository;

    @Scheduled(cron = "${strava.full-sync.cron:0 30 3 * * SUN}", zone = "${app.timezone}")
    public void runFullSync() {
        try {
            if (profileRepository.findFirst().isEmpty()) {
                return;
            }
            if (jobRepository.findUnfinished("IMPORT").isPresent()) {
                log.info("Weekly full sync skipped: an import job is active");
                return;
            }
            importJobService.create("FULL");
        } catch (Exception e) {
            log.warn("Weekly full sync could not be queued: {}", e.getMessage());
        }
    }
}
