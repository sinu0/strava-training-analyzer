package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;

class PlanDayCompletionTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 21);
    private final TrainingPlanRepository plans = mock(TrainingPlanRepository.class);
    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final WorkoutExecutionRepository executions = mock(WorkoutExecutionRepository.class);
    private final PlanDayCompletion rule = new PlanDayCompletion(
            Clock.fixed(Instant.parse("2026-12-21T18:00:00Z"), ZoneId.of("Europe/Warsaw")), plans, activities, executions);

    private static Activity ride(int hour) {
        return Activity.builder().id(UUID.randomUUID()).sportType("cycling")
                .startedAt(OffsetDateTime.of(2026, 12, 21, hour, 0, 0, 0, ZoneOffset.UTC)).build();
    }

    @Test
    void theDaysOnlyPlanIsDoneByItsOnlyRide() {
        when(plans.findByDateRange(any(), any())).thenReturn(List.of(TrainingPlan.builder().date(TODAY).build()));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride(8)));

        assertThat(rule.doneByTheDaysRide(TODAY)).isTrue();
    }

    @Test
    void twoRidesLeaveThePlanOpen() {
        when(plans.findByDateRange(any(), any())).thenReturn(List.of(TrainingPlan.builder().date(TODAY).build()));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(ride(7), ride(16)));

        assertThat(rule.doneByTheDaysRide(TODAY)).isFalse();
    }

    @Test
    void aRideLinkedToAnotherPlanIsNotFree() {
        Activity linked = ride(8);
        when(plans.findByDateRange(TODAY, TODAY)).thenReturn(List.of(TrainingPlan.builder().date(TODAY).build()));
        when(plans.findByDateRange(TODAY.minusDays(31), TODAY.plusDays(31))).thenReturn(List.of(
                TrainingPlan.builder().date(TODAY).build(),
                TrainingPlan.builder().date(TODAY.minusDays(1)).actualActivityId(linked.getId()).build()));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(linked));

        assertThat(rule.doneByTheDaysRide(TODAY)).isFalse();
    }
}
