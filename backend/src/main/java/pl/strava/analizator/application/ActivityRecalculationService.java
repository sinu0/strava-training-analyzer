package pl.strava.analizator.application;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;

/**
 * Recomputes what is derived from stored activities: metrics and training effect (the persistent
 * recalculation job) or the training effect alone (admin action). One failing activity does not stop the rest.
 */
@Service
@RequiredArgsConstructor
public class ActivityRecalculationService {

    private static final Logger log = LoggerFactory.getLogger(ActivityRecalculationService.class);

    private final AthleteProfileRepository profileRepository;
    private final ActivityRepository activityRepository;
    private final ActivityImportPipeline pipeline;
    private final pl.strava.analizator.domain.metrics.LapMetricsService lapMetricsService;

    /** Metrics and training effect of every activity; needs an athlete profile. Returns the number of activities whose pipeline failed. */
    public int recalculateAllActivityMetrics() {
        AthleteProfile profile = profileRepository.findFirst()
                .orElseThrow(() -> new ProfileNotFoundException("No athlete profile found. Connect Strava first."));
        List<Activity> activities = activityRepository.findAll();
        log.info("Recalculating activity metrics for {} activities", activities.size());
        int success = 0;
        for (Activity activity : activities) {
            // the training effect is derived from the same streams and profile, so it must follow too
            if (pipeline.run(activity, null, profile, ActivityImportPipeline.METRICS_AND_EFFECT, stage -> { })) {
                success++;
            }
            // lap NP/VI/intensity were computed once at sync, by the method and FTP of that day
            if (activity.getLaps() != null && !activity.getLaps().isEmpty()) {
                try {
                    activityRepository.updateLaps(activity.getId(), lapMetricsService.enrichLaps(activity, profile.getFtpWatts()));
                } catch (RuntimeException e) {
                    log.warn("Lap metrics of activity {} not recalculated: {}", activity.getId(), e.getMessage());
                }
            }
        }
        log.info("Recalculated activity metrics: {}/{} succeeded", success, activities.size());
        return activities.size() - success;
    }
}
