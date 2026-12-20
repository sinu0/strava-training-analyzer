package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;

class ActivityRecalculationServiceTest {

    private final AthleteProfileRepository profiles = mock(AthleteProfileRepository.class);
    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final DailySummaryRepository summaries = mock(DailySummaryRepository.class);
    private final ActivityTrainingEffectRepository effects = mock(ActivityTrainingEffectRepository.class);
    private final WorkoutEvaluationService evaluation = mock(WorkoutEvaluationService.class);
    private final MetricRegistry metricRegistry = mock(MetricRegistry.class);
    private final MetricPersistenceService metricPersistence = mock(MetricPersistenceService.class);
    private final ActivityImportPipeline pipeline = new ActivityImportPipeline(metricRegistry,
            metricPersistence, evaluation, effects, summaries,
            mock(pl.strava.analizator.application.heatmap.HeatmapService.class), null, null, null, null, null);
    private final ActivityRecalculationService service =
            new ActivityRecalculationService(profiles, activities, pipeline);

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

        var result = service.recalculateAllTrainingEffects();

        assertThat(result).containsEntry("total", 2).containsEntry("success", 1).containsEntry("failed", 1);
        verify(effects, times(1)).save(effect);
    }

    @Test
    void recalculatesMetricsAndTrainingEffectOfEveryActivity() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).build();
        Activity first = Activity.builder().id(UUID.randomUUID()).externalId("501")
                .startedAt(OffsetDateTime.of(2026, 9, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        Activity second = Activity.builder().id(UUID.randomUUID()).externalId("502").build();
        ActivityTrainingEffect effect = ActivityTrainingEffect.builder().build();
        when(profiles.findFirst()).thenReturn(Optional.of(profile));
        when(activities.findAll()).thenReturn(List.of(first, second));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());
        when(summaries.findByDate(any())).thenReturn(Optional.empty());
        when(evaluation.calculateTrainingEffect(eq(first), eq(profile), isNull())).thenReturn(effect);

        service.recalculateAllActivityMetrics();

        verify(metricRegistry).calculateAllActivityMetrics(first, profile);
        verify(metricRegistry).calculateAllActivityMetrics(second, profile);
        verify(effects).save(effect);
    }

    @Test
    void metricRecalculationContinuesAfterOneActivityFails() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).build();
        Activity bad = Activity.builder().id(UUID.randomUUID()).externalId("1").build();
        Activity good = Activity.builder().id(UUID.randomUUID()).externalId("2").build();
        when(profiles.findFirst()).thenReturn(Optional.of(profile));
        when(activities.findAll()).thenReturn(List.of(bad, good));
        when(metricRegistry.calculateAllActivityMetrics(bad, profile)).thenThrow(new IllegalStateException("broken"));
        when(metricRegistry.calculateAllActivityMetrics(good, profile)).thenReturn(Map.of("np", mock(MetricResult.class)));

        service.recalculateAllActivityMetrics();

        verify(metricPersistence).saveActivityMetrics(eq(good.getId()), any());
    }

    @Test
    void metricRecalculationNeedsAProfile() {
        when(profiles.findFirst()).thenReturn(Optional.empty());

        assertThatThrownBy(service::recalculateAllActivityMetrics).isInstanceOf(ProfileNotFoundException.class);
    }
}
