package pl.strava.analizator.application;

import pl.strava.analizator.preferences.application.TrainingPreferencesService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.application.dto.LoadAnalyticsDto;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.DataAvailability;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.preferences.domain.TrainingPreferences;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.CoachingFeedbackRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.domain.model.DailySummary;
import pl.strava.analizator.domain.model.TrainingDecisionEngine;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.health.application.HealthService;

class AthleteSnapshotServiceTest {

    // Monday 2026-12-21, 15:00 in Warsaw
    private static final ZoneId ZONE = ZoneId.of("Europe/Warsaw");
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-21T14:00:00Z"), ZONE);
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 21);

    private final TrainingPreferencesService preferences = mock(TrainingPreferencesService.class);
    private final TrainingLoadService load = mock(TrainingLoadService.class);
    private final TrainingPlanRepository plans = mock(TrainingPlanRepository.class);
    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final DailySummaryRepository summaries = mock(DailySummaryRepository.class);
    private final AthleteSnapshotService service = new AthleteSnapshotService(CLOCK, preferences, load, mock(HealthService.class),
            mock(AthleteProfileRepository.class), plans, mock(CoachingFeedbackRepository.class), activities, summaries,
            new PlanDayCompletion(CLOCK, plans, activities, mock(pl.strava.analizator.domain.port.WorkoutExecutionRepository.class)));

    @BeforeEach
    void setUp() {
        when(preferences.get()).thenReturn(TrainingPreferences.builder().availableMinutes(Map.of("MONDAY", 120)).build());
        when(load.getLoad(any(), any())).thenReturn(LoadAnalyticsDto.builder().availability(DataAvailability.AVAILABLE).points(List.of()).build());
    }

    private static Activity session(String sportType, int minutes) {
        return Activity.builder().id(UUID.randomUUID()).sportType(sportType).movingTimeSec(minutes * 60)
                .startedAt(OffsetDateTime.of(2026, 12, 21, 7, 0, 0, 0, java.time.ZoneOffset.UTC)).build();
    }

    private static TrainingPlan plan() {
        return TrainingPlan.builder().id(UUID.randomUUID()).date(TODAY).plannedType("THRESHOLD").plannedDurationMin(60)
                .plannedTss(BigDecimal.valueOf(70)).status(TrainingPlanStatus.PLANNED).build();
    }

    @Test
    void aGymSessionIsNotTodaysTrainingAndKeepsTheRidingTime() {
        when(plans.findByDateRange(TODAY, TODAY)).thenReturn(List.of());
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(session("strength", 45)));

        var snapshot = service.today();

        assertThat(snapshot.isAlreadyCompletedToday()).isFalse();
        assertThat(snapshot.getAvailableMinutes()).isEqualTo(120);
    }

    @Test
    void theDaysOnlyPlanIsDoneByTheDaysOnlyRideEvenWithoutThePlayer() {
        when(plans.findByDateRange(TODAY, TODAY)).thenReturn(List.of(plan()));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(session("cycling", 60), session("walking", 30)));

        var snapshot = service.today();

        assertThat(snapshot.getPlannedWorkoutId()).isNull();
        assertThat(snapshot.isAlreadyCompletedToday()).isTrue();
        assertThat(snapshot.getAvailableMinutes()).isEqualTo(60);
    }

    @Test
    void aBadMorningCheckInAloneSendsTheCoachToRest() {
        when(plans.findByDateRange(TODAY, TODAY)).thenReturn(List.of());
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of());
        when(summaries.findByDate(TODAY)).thenReturn(java.util.Optional.of(DailySummary.builder().date(TODAY)
                .checkInSleepQuality((short) 1).checkInLegFreshness((short) 1).checkInMotivation((short) 1).checkInSoreness((short) 5).build()));

        var snapshot = service.today();

        assertThat(snapshot.getRecoveryScore()).isEqualTo(30);
        assertThat(new TrainingDecisionEngine().decide(snapshot).getDecision()).isEqualTo("REST");
    }

    @Test
    void aPlanWithNoRideYetStaysPlanned() {
        TrainingPlan plan = plan();
        when(plans.findByDateRange(TODAY, TODAY)).thenReturn(List.of(plan));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of());

        assertThat(service.today().getPlannedWorkoutId()).isEqualTo(plan.getId());
    }
}
