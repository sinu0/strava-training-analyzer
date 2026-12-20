package pl.strava.analizator.application;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

/** Recomputes the stored training effect of every activity (admin action). */
@Service
@RequiredArgsConstructor
public class TrainingEffectRecalculationService {

    private static final Logger log = LoggerFactory.getLogger(TrainingEffectRecalculationService.class);

    private final AthleteProfileRepository profileRepository;
    private final ActivityRepository activityRepository;
    private final DailySummaryRepository dailySummaryRepository;
    private final ActivityTrainingEffectRepository trainingEffectRepository;
    private final WorkoutEvaluationService workoutEvaluationService;

    /** Returns {@code status}, {@code total}, {@code success}, {@code failed}; one failing activity does not stop the rest. */
    public Map<String, Object> recalculateAll() {
        AthleteProfile profile = profileRepository.findFirst().orElse(null);
        int success = 0;
        int failed = 0;
        for (Activity activity : activityRepository.findAll()) {
            try {
                DailySummary daySummary = activity.getStartedAt() == null ? null
                        : dailySummaryRepository.findByDate(activity.getStartedAt().toLocalDate()).orElse(null);
                trainingEffectRepository.save(workoutEvaluationService.calculateTrainingEffect(activity, profile, daySummary));
                success++;
            } catch (Exception e) {
                log.warn("Failed to calculate training effect for activity {}: {}", activity.getId(), e.getMessage());
                failed++;
            }
        }
        log.info("Recalculated training effects: {}/{} succeeded", success, success + failed);
        return Map.of("status", "ok", "total", success + failed, "success", success, "failed", failed);
    }
}
