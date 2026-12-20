package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

class TrainingEffectRecalculationServiceTest {

    private final AthleteProfileRepository profiles = mock(AthleteProfileRepository.class);
    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final DailySummaryRepository summaries = mock(DailySummaryRepository.class);
    private final ActivityTrainingEffectRepository effects = mock(ActivityTrainingEffectRepository.class);
    private final WorkoutEvaluationService evaluation = mock(WorkoutEvaluationService.class);
    private final ActivityImportPipeline pipeline = new ActivityImportPipeline(mock(MetricRegistry.class),
            mock(MetricPersistenceService.class), evaluation, effects, summaries,
            mock(pl.strava.analizator.application.heatmap.HeatmapService.class), null, null, null, null, null);
    private final TrainingEffectRecalculationService service =
            new TrainingEffectRecalculationService(profiles, activities, pipeline);

    @Test
    void oneFailingActivityDoesNotStopTheRest() {
        Activity good = Activity.builder().id(UUID.randomUUID())
                .startedAt(OffsetDateTime.of(2026, 5, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        Activity bad = Activity.builder().id(UUID.randomUUID()).build();
        ActivityTrainingEffect effect = ActivityTrainingEffect.builder().build();
        when(profiles.findFirst()).thenReturn(Optional.empty());
        when(activities.findAll()).thenReturn(List.of(bad, good));
        when(summaries.findByDate(any())).thenReturn(Optional.empty());
        when(evaluation.calculateTrainingEffect(eq(bad), isNull(), isNull())).thenThrow(new IllegalStateException("no data"));
        when(evaluation.calculateTrainingEffect(eq(good), isNull(), isNull())).thenReturn(effect);

        var result = service.recalculateAll();

        assertThat(result).containsEntry("total", 2).containsEntry("success", 1).containsEntry("failed", 1);
        verify(effects, times(1)).save(effect);
    }
}
