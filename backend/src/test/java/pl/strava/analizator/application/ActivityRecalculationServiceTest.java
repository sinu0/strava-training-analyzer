package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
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

class ActivityRecalculationServiceTest {

    private final AthleteProfileRepository profiles = mock(AthleteProfileRepository.class);
    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final pl.strava.analizator.domain.port.ActivityReadRepository reads = mock(pl.strava.analizator.domain.port.ActivityReadRepository.class);
    private final ActivityTrainingEffectRepository effects = mock(ActivityTrainingEffectRepository.class);
    private final WorkoutEvaluationService evaluation = mock(WorkoutEvaluationService.class);
    private final MetricRegistry metricRegistry = mock(MetricRegistry.class);
    private final MetricPersistenceService metricPersistence = mock(MetricPersistenceService.class);
    private final ActivityImportPipeline pipeline = new ActivityImportPipeline(metricRegistry,
            metricPersistence, evaluation, effects,
            mock(pl.strava.analizator.heatmap.application.HeatmapService.class), null, null, null, null, null);
    private final pl.strava.analizator.domain.port.FtpHistoryRepository ftpHistory =
            mock(pl.strava.analizator.domain.port.FtpHistoryRepository.class);
    private final ActivityRecalculationService service =
            new ActivityRecalculationService(profiles, activities, reads, pipeline, new pl.strava.analizator.domain.metrics.LapMetricsService(),
                    new FtpHistoryService(ftpHistory, java.time.Clock.systemUTC()));

    @Test
    void recalculatesMetricsAndTrainingEffectOfEveryActivity() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).build();
        Activity first = Activity.builder().id(UUID.randomUUID()).externalId("501")
                .startedAt(OffsetDateTime.of(2026, 9, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        Activity second = Activity.builder().id(UUID.randomUUID()).externalId("502").build();
        ActivityTrainingEffect effect = ActivityTrainingEffect.builder().build();
        when(profiles.findFirst()).thenReturn(Optional.of(profile));
        stored(first, second);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());
        when(evaluation.calculateTrainingEffect(eq(first), eq(profile))).thenReturn(effect);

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
        stored(bad, good);
        when(metricRegistry.calculateAllActivityMetrics(bad, profile)).thenThrow(new IllegalStateException("broken"));
        when(metricRegistry.calculateAllActivityMetrics(good, profile)).thenReturn(Map.of("np", mock(MetricResult.class)));

        assertThat(service.recalculateAllActivityMetrics()).isEqualTo(1);

        verify(metricPersistence).saveActivityMetrics(eq(good.getId()), any());
    }

    @Test
    void lapMetricsFollowTheCurrentFtpAndOnlyTheLapsAreWritten() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).ftpWatts((short) 250).build();
        int[] power = new int[600];
        java.util.Arrays.fill(power, 240);
        Activity ride = Activity.builder().id(UUID.randomUUID()).externalId("9").powerStream(power)
                .laps(List.of(pl.strava.analizator.domain.vo.Lap.builder().lapIndex(0).startIndex(0).endIndex(600)
                        .intensityClass("ENDURANCE").build()))
                .build();
        Activity noLaps = Activity.builder().id(UUID.randomUUID()).externalId("10").build();
        when(profiles.findFirst()).thenReturn(Optional.of(profile));
        stored(ride, noLaps);
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        service.recalculateAllActivityMetrics();

        @SuppressWarnings("unchecked")
        var laps = org.mockito.ArgumentCaptor.forClass((Class<List<pl.strava.analizator.domain.vo.Lap>>) (Class<?>) List.class);
        verify(activities).updateLaps(eq(ride.getId()), laps.capture());
        assertThat(laps.getValue()).singleElement()
                .satisfies(lap -> assertThat(lap.getIntensityClass()).isNotEqualTo("ENDURANCE")); // 96 % of the new FTP
        verify(activities, org.mockito.Mockito.never()).updateLaps(eq(noLaps.getId()), any());
        verify(activities, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void eachRideIsRecalculatedWithTheFtpValidOnItsDate() {
        AthleteProfile profile = AthleteProfile.builder().id(UUID.randomUUID()).ftpWatts((short) 280).build();
        Activity old = Activity.builder().id(UUID.randomUUID()).externalId("old")
                .startedAt(OffsetDateTime.of(2026, 3, 1, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        Activity recent = Activity.builder().id(UUID.randomUUID()).externalId("recent")
                .startedAt(OffsetDateTime.of(2026, 12, 20, 8, 0, 0, 0, ZoneOffset.UTC)).build();
        when(profiles.findFirst()).thenReturn(Optional.of(profile));
        stored(old, recent);
        when(ftpHistory.findFtpOn(java.time.LocalDate.of(2026, 3, 1))).thenReturn(Optional.of((short) 230));
        when(ftpHistory.findFtpOn(java.time.LocalDate.of(2026, 12, 20))).thenReturn(Optional.of((short) 280));
        when(metricRegistry.calculateAllActivityMetrics(any(), any())).thenReturn(Map.of());

        service.recalculateAllActivityMetrics();

        verify(metricRegistry).calculateAllActivityMetrics(eq(old),
                org.mockito.ArgumentMatchers.argThat(p -> p.getFtpWatts() == 230));
        verify(metricRegistry).calculateAllActivityMetrics(recent, profile);
    }

    @Test
    void metricRecalculationNeedsAProfile() {
        when(profiles.findFirst()).thenReturn(Optional.empty());

        assertThatThrownBy(service::recalculateAllActivityMetrics).isInstanceOf(ProfileNotFoundException.class);
    }

    private void stored(Activity... rides) {
        when(reads.findAllCores()).thenReturn(java.util.Arrays.stream(rides)
                .map(ride -> pl.strava.analizator.domain.model.ActivityCoreView.builder().id(ride.getId()).build()).toList());
        for (Activity ride : rides) when(activities.findById(ride.getId())).thenReturn(Optional.of(ride));
    }
}
