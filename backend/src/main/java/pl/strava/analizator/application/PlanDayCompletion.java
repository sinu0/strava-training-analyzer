package pl.strava.analizator.application;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;

/**
 * The calendar's rule for a plan without a linked ride: the day's only plan is done by the day's only free ride
 * (ridden outdoors or on Zwift). A ride linked to a plan or a player run is not free. Today and the coach share it;
 * Today took any ride of the day, the coach any one ride, so the two disagreed.
 */
@Service
@RequiredArgsConstructor
public class PlanDayCompletion {

    /** Links to plans this far around the day are looked up (a ride linked by hand to an older missed plan). */
    private static final int LINK_WINDOW_DAYS = 31;

    private final Clock clock;
    private final TrainingPlanRepository plans;
    private final ActivityRepository activities;
    private final WorkoutExecutionRepository executions;

    public boolean doneByTheDaysRide(LocalDate day) {
        if (plans.findByDateRange(day, day).size() != 1) return false;
        Set<UUID> linked = plans.findByDateRange(day.minusDays(LINK_WINDOW_DAYS), day.plusDays(LINK_WINDOW_DAYS)).stream()
                .map(plan -> plan.getActualActivityId()).filter(Objects::nonNull).collect(Collectors.toSet());
        long freeRides = activities.findByStartedAtBetween(day.atStartOfDay(clock.getZone()).toOffsetDateTime(),
                        day.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime()).stream()
                .filter(Activity::isCycling)
                .filter(ride -> !linked.contains(ride.getId()) && !executions.isActivityLinked(ride.getId()))
                .count();
        return freeRides == 1;
    }
}
