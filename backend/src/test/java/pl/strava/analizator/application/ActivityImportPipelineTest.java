package pl.strava.analizator.application;

import pl.strava.analizator.routes.application.RouteMatchingService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.application.ai.AiActivityNoteService;
import pl.strava.analizator.heatmap.application.HeatmapService;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

class ActivityImportPipelineTest {

    private final MetricRegistry metricRegistry = mock(MetricRegistry.class);
    private final MetricPersistenceService metricPersistence = mock(MetricPersistenceService.class);
    private final WorkoutEvaluationService evaluation = mock(WorkoutEvaluationService.class);
    private final ActivityTrainingEffectRepository effects = mock(ActivityTrainingEffectRepository.class);
    private final DailySummaryRepository summaries = mock(DailySummaryRepository.class);
    private final HeatmapService heatmap = mock(HeatmapService.class);
    private final AiActivityNoteService aiNotes = mock(AiActivityNoteService.class);
    private final ActivityDataQualityService quality = mock(ActivityDataQualityService.class);
    private final SegmentAnalysisService segments = mock(SegmentAnalysisService.class);
    private final RouteMatchingService routes = mock(RouteMatchingService.class);
    private final WorkoutActivityMatchingService workoutMatching = mock(WorkoutActivityMatchingService.class);
    private final ActivityImportPipeline pipeline = new ActivityImportPipeline(metricRegistry, metricPersistence,
            evaluation, effects, summaries, heatmap, aiNotes, quality, segments, routes, workoutMatching);

    private final AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).build();
    private final Activity activity = Activity.builder().id(UUID.randomUUID()).externalId("1")
            .startedAt(OffsetDateTime.parse("2026-09-01T08:00:00Z")).build();
    private final ActivityTrainingEffect effect = ActivityTrainingEffect.builder().build();

    @Test
    void runsEveryStepInOrderAndReportsTheirStages() {
        when(metricRegistry.calculateAllActivityMetrics(activity, profile)).thenReturn(Map.of("np", mock(MetricResult.class)));
        when(summaries.findByDate(any())).thenReturn(Optional.empty());
        when(evaluation.calculateTrainingEffect(activity, profile, null)).thenReturn(effect);
        List<SyncStage> stages = new ArrayList<>();

        boolean ok = pipeline.run(activity, activity, profile, ActivityImportPipeline.AFTER_FETCH, stages::add);

        assertThat(ok).isTrue();
        var order = inOrder(heatmap, segments, routes, metricPersistence, effects, quality, aiNotes, workoutMatching);
        order.verify(heatmap).invalidate(activity.getId());
        order.verify(heatmap).refreshAsync();
        order.verify(segments).importActivity(any(), any(), any());
        order.verify(routes).matchActivity(activity);
        order.verify(metricPersistence).saveActivityMetrics(any(), any());
        order.verify(effects).save(effect);
        order.verify(quality).assessAndSave(activity);
        order.verify(aiNotes).enqueueNoteGeneration(activity.getId());
        order.verify(workoutMatching).matchImported(activity);
        assertThat(stages).containsExactly(SyncStage.CALCULATE_METRICS, SyncStage.DERIVE_INSIGHTS);
    }

    @Test
    void aFailingStepIsLoggedAndTheRestStillRun() {
        doThrow(new RuntimeException("tiles")).when(heatmap).invalidate(any());
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenThrow(new RuntimeException("metrics"));
        when(quality.assessAndSave(any())).thenThrow(new RuntimeException("quality"));

        boolean ok = pipeline.run(activity, activity, profile, ActivityImportPipeline.AFTER_FETCH, stage -> { });

        assertThat(ok).isFalse();
        verify(routes).matchActivity(activity);
        verify(evaluation).calculateTrainingEffect(any(), any(), any());
        verify(aiNotes).enqueueNoteGeneration(activity.getId());
        verify(workoutMatching).matchImported(activity);
    }

    @Test
    void runsOnlyTheChosenSteps() {
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        pipeline.run(activity, null, profile, ActivityImportPipeline.METRICS_AND_EFFECT, stage -> { });

        verify(metricRegistry).calculateAllActivityMetrics(activity, profile);
        verify(evaluation).calculateTrainingEffect(any(), any(), any());
        verifyNoInteractions(heatmap, segments, routes, quality, aiNotes, workoutMatching);
    }

    @Test
    void optionalServicesThatAreOffAreSkipped() {
        ActivityImportPipeline minimal = new ActivityImportPipeline(metricRegistry, metricPersistence,
                evaluation, effects, summaries, heatmap, null, null, null, null, null);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        boolean ok = minimal.run(activity, activity, profile, ActivityImportPipeline.AFTER_FETCH, stage -> { });

        assertThat(ok).isTrue();
        verify(aiNotes, never()).enqueueNoteGeneration(any());
    }

    @Test
    void trainingEffectWithoutAStartTimeHasNoDaySummary() {
        Activity undated = activity.toBuilder().startedAt(null).build();
        when(evaluation.calculateTrainingEffect(undated, null, null)).thenReturn(effect);

        boolean ok = pipeline.run(undated, null, null, Set.of(ActivityImportPipeline.Step.TRAINING_EFFECT), stage -> { });

        assertThat(ok).isTrue();
        verify(effects).save(effect);
        verifyNoInteractions(summaries);
    }
}
