package pl.strava.analizator.application;

import java.util.List;
import java.util.Map;
import java.util.Set;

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

    /** Metrics and training effect of every activity; needs an athlete profile. */
    public void recalculateAllActivityMetrics() {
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
        }
        log.info("Recalculated activity metrics: {}/{} succeeded", success, activities.size());
    }

    /** Returns {@code status}, {@code total}, {@code success}, {@code failed}; one failing activity does not stop the rest. */
    public Map<String, Object> recalculateAllTrainingEffects() {
        AthleteProfile profile = profileRepository.findFirst().orElse(null);
        int success = 0;
        int failed = 0;
        for (Activity activity : activityRepository.findAll()) {
            if (pipeline.run(activity, null, profile, Set.of(ActivityImportPipeline.Step.TRAINING_EFFECT), stage -> { })) {
                success++;
            } else {
                failed++;
            }
        }
        log.info("Recalculated training effects: {}/{} succeeded", success, success + failed);
        return Map.of("status", "ok", "total", success + failed, "success", success, "failed", failed);
    }
}
