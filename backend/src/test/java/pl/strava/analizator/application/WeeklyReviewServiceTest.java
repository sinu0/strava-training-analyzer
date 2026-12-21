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
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.CoachingFeedbackRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;

class WeeklyReviewServiceTest {

    private final TrainingPlanRepository plans = mock(TrainingPlanRepository.class);
    private final ActivityRepository activities = mock(ActivityRepository.class);
    private final CoachingFeedbackRepository feedback = mock(CoachingFeedbackRepository.class);
    private final pl.strava.analizator.domain.port.WorkoutExecutionRepository executions = mock(pl.strava.analizator.domain.port.WorkoutExecutionRepository.class);
    private final WeeklyReviewService service = new WeeklyReviewService(
            Clock.fixed(Instant.parse("2026-09-14T10:00:00Z"), ZoneId.of("Europe/Warsaw")), plans, activities, feedback, executions);

    @Test
    void aPlanRiddenOutdoorsCountsAsDoneAndGymSessionsAreNotRides() {
        LocalDate monday = LocalDate.of(2026, 9, 7);
        when(plans.findByDateRange(monday, monday.plusDays(6))).thenReturn(List.of(
                TrainingPlan.builder().id(UUID.randomUUID()).date(monday).status(TrainingPlanStatus.PLANNED).plannedDurationMin(60).build(),
                TrainingPlan.builder().id(UUID.randomUUID()).date(monday.plusDays(2)).status(TrainingPlanStatus.PLANNED).plannedDurationMin(60).build()));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(
                Activity.builder().id(UUID.randomUUID()).sportType("cycling").movingTimeSec(3600)
                        .startedAt(OffsetDateTime.parse("2026-09-07T16:00:00Z")).build(),
                Activity.builder().id(UUID.randomUUID()).sportType("strength").movingTimeSec(3600)
                        .startedAt(OffsetDateTime.parse("2026-09-09T16:00:00Z")).build()));
        when(feedback.findBetween(any(), any())).thenReturn(List.of());

        var review = service.review(monday);

        assertThat(review.getCompletedSessions()).isEqualTo(1);
        assertThat(review.getActivityCount()).isEqualTo(1);
        assertThat(review.getActualMinutes()).isEqualTo(60);
    }

    @Test
    void aRideLinkedToOnePlanDoesNotAlsoCompleteAnotherOnItsDay() {
        LocalDate monday = LocalDate.of(2026, 9, 7);
        UUID ride = UUID.randomUUID();
        when(plans.findByDateRange(monday, monday.plusDays(6))).thenReturn(List.of(
                TrainingPlan.builder().id(UUID.randomUUID()).date(monday.plusDays(1)).status(TrainingPlanStatus.PLANNED).plannedDurationMin(60).build(),
                TrainingPlan.builder().id(UUID.randomUUID()).date(monday.plusDays(2)).status(TrainingPlanStatus.PLANNED)
                        .actualActivityId(ride).plannedDurationMin(60).build()));
        when(activities.findByStartedAtBetween(any(), any())).thenReturn(List.of(
                Activity.builder().id(ride).sportType("cycling").movingTimeSec(3600).startedAt(OffsetDateTime.parse("2026-09-08T16:00:00Z")).build()));
        when(feedback.findBetween(any(), any())).thenReturn(List.of());

        assertThat(service.review(monday).getCompletedSessions()).isEqualTo(1); // as the calendar shows it
    }
}
