package pl.strava.analizator.application;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;

import pl.strava.analizator.application.SyncService.SyncProgressListener;
import pl.strava.analizator.application.SyncService.SyncStage;
import pl.strava.analizator.application.ai.AiActivityNoteService;
import pl.strava.analizator.application.heatmap.HeatmapService;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

/**
 * The derived-data steps that follow storing an activity, in one fixed order. Import, repairs and
 * recalculation each run a subset; every step runs in the same try/log/continue wrapper, so one
 * failing step never stops the others.
 */
@Service
public class ActivityImportPipeline {

    private static final Logger log = LoggerFactory.getLogger(ActivityImportPipeline.class);

    /** Declaration order is execution order. */
    public enum Step {
        HEATMAP(null),
        SEGMENTS(null),
        ROUTE_MATCH(null),
        METRICS(SyncStage.CALCULATE_METRICS),
        TRAINING_EFFECT(SyncStage.DERIVE_INSIGHTS),
        DATA_QUALITY(null),
        AI_NOTE(null),
        WORKOUT_MATCH(null);

        private final SyncStage stage;

        Step(SyncStage stage) {
            this.stage = stage;
        }
    }

    /** A freshly fetched activity was stored: every step. */
    public static final Set<Step> AFTER_FETCH = Set.copyOf(EnumSet.allOf(Step.class));
    /** The stored streams are complete, only the derived data is missing. */
    public static final Set<Step> DERIVED_ONLY = Set.copyOf(EnumSet.range(Step.METRICS, Step.WORKOUT_MATCH));
    /** What depends on the streams and the athlete profile. */
    public static final Set<Step> METRICS_AND_EFFECT = Set.of(Step.METRICS, Step.TRAINING_EFFECT);

    private final MetricRegistry metricRegistry;
    private final MetricPersistenceService metricPersistenceService;
    private final WorkoutEvaluationService workoutEvaluationService;
    private final ActivityTrainingEffectRepository trainingEffectRepository;
    private final DailySummaryRepository dailySummaryRepository;
    private final HeatmapService heatmapService;
    private final AiActivityNoteService aiActivityNoteService;
    private final ActivityDataQualityService dataQualityService;
    private final SegmentAnalysisService segmentAnalysisService;
    private final RouteMatchingService routeMatchingService;
    private final WorkoutActivityMatchingService workoutActivityMatchingService;

    public ActivityImportPipeline(MetricRegistry metricRegistry,
                                  MetricPersistenceService metricPersistenceService,
                                  WorkoutEvaluationService workoutEvaluationService,
                                  ActivityTrainingEffectRepository trainingEffectRepository,
                                  DailySummaryRepository dailySummaryRepository,
                                  HeatmapService heatmapService,
                                  @Nullable AiActivityNoteService aiActivityNoteService,
                                  @Nullable ActivityDataQualityService dataQualityService,
                                  @Nullable SegmentAnalysisService segmentAnalysisService,
                                  @Nullable RouteMatchingService routeMatchingService,
                                  @Nullable WorkoutActivityMatchingService workoutActivityMatchingService) {
        this.metricRegistry = metricRegistry;
        this.metricPersistenceService = metricPersistenceService;
        this.workoutEvaluationService = workoutEvaluationService;
        this.trainingEffectRepository = trainingEffectRepository;
        this.dailySummaryRepository = dailySummaryRepository;
        this.heatmapService = heatmapService;
        this.aiActivityNoteService = aiActivityNoteService;
        this.dataQualityService = dataQualityService;
        this.segmentAnalysisService = segmentAnalysisService;
        this.routeMatchingService = routeMatchingService;
        this.workoutActivityMatchingService = workoutActivityMatchingService;
    }

    /**
     * Runs the chosen steps on a stored activity.
     *
     * @param fetched the activity as the source returned it (segment efforts live only there); needed by SEGMENTS
     * @return whether every chosen step succeeded
     */
    public boolean run(Activity activity, @Nullable Activity fetched, AthleteProfile profile,
                       Set<Step> steps, SyncProgressListener progress) {
        boolean allSucceeded = true;
        for (Step step : Step.values()) {
            if (!steps.contains(step)) {
                continue;
            }
            if (step.stage != null) {
                progress.onStage(step.stage);
            }
            try {
                execute(step, activity, fetched, profile);
            } catch (Exception e) {
                allSucceeded = false;
                log.warn("Step {} failed for activity {}: {}", step, activity.getExternalId(), e.getMessage());
            }
        }
        return allSucceeded;
    }

    private void execute(Step step, Activity activity, Activity fetched, AthleteProfile profile) {
        switch (step) {
            case HEATMAP -> {
                heatmapService.invalidate(activity.getId());
                heatmapService.refreshAsync();
            }
            case SEGMENTS -> {
                if (segmentAnalysisService != null) {
                    segmentAnalysisService.importActivity(activity, fetched.getSegmentEfforts(),
                            fetched.getSegmentDataAvailability());
                }
            }
            case ROUTE_MATCH -> {
                if (routeMatchingService != null) routeMatchingService.matchActivity(activity);
            }
            case METRICS -> {
                Map<String, MetricResult> metrics = metricRegistry.calculateAllActivityMetrics(activity, profile);
                if (!metrics.isEmpty()) {
                    metricPersistenceService.saveActivityMetrics(activity.getId(), metrics);
                }
            }
            case TRAINING_EFFECT -> {
                DailySummary daySummary = activity.getStartedAt() == null ? null
                        : dailySummaryRepository.findByDate(activity.getStartedAt().toLocalDate()).orElse(null);
                trainingEffectRepository.save(
                        workoutEvaluationService.calculateTrainingEffect(activity, profile, daySummary));
            }
            case DATA_QUALITY -> {
                if (dataQualityService != null) dataQualityService.assessAndSave(activity);
            }
            case AI_NOTE -> {
                if (aiActivityNoteService != null) aiActivityNoteService.enqueueNoteGeneration(activity.getId());
            }
            case WORKOUT_MATCH -> {
                if (workoutActivityMatchingService != null) workoutActivityMatchingService.matchImported(activity);
            }
        }
    }

    /** Whether the stored streams are complete enough that the activity need not be fetched again. */
    public static boolean hasFullData(Activity activity) {
        boolean hasTime = activity.getTimeStream() != null && activity.getTimeStream().length > 0;
        boolean hasTrainingStream = hasValues(activity.getPowerStream())
                || hasValues(activity.getHeartrateStream())
                || hasValues(activity.getCadenceStream())
                || hasValues(activity.getDistanceStream())
                || hasValues(activity.getVelocityStream());
        boolean hasLatitude = hasValues(activity.getLatStream());
        boolean hasLongitude = hasValues(activity.getLngStream());
        boolean hasPolyline = activity.getSummaryPolyline() != null
                && !activity.getSummaryPolyline().isBlank();
        boolean routeIsConsistent = (!hasLatitude && !hasLongitude && !hasPolyline)
                || (hasLatitude && hasLongitude && hasPolyline);
        return hasTime && hasTrainingStream && routeIsConsistent;
    }

    private static boolean hasValues(int[] values) {
        return values != null && values.length > 0;
    }

    private static boolean hasValues(double[] values) {
        return values != null && values.length > 0;
    }
}
