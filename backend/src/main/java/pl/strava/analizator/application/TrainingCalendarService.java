package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.PlanProjectionService.PlannedDay;
import pl.strava.analizator.application.dto.CalendarActivitySummaryDto;
import pl.strava.analizator.application.dto.CalendarDayDto;
import pl.strava.analizator.application.dto.CalendarSessionDto;
import pl.strava.analizator.application.dto.CoachMemorySummaryDto;
import pl.strava.analizator.application.dto.TrainingExecutionAssessmentDto;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.WorkoutExecutionRepository;

/** The calendar: planned sessions next to the rides done, with projections for the days ahead. */
@Service
@RequiredArgsConstructor
public class TrainingCalendarService {

    private final Clock clock;
    private final TrainingPlanRepository trainingPlanRepository;
    private final ActivityRepository activityRepository;
    private final ActivityMetricRepository activityMetricRepository;
    private final WorkoutExecutionRepository executionRepository;
    private final TrainingPlanService trainingPlanService;
    private final CoachMemoryService coachMemoryService;
    private final PlanProjectionService planProjectionService;

    public List<CalendarDayDto> getCalendarView(LocalDate from, LocalDate to) {
        List<TrainingPlan> plans = trainingPlanRepository.findByDateRange(from, to);
        List<Activity> activities = activityRepository.findByStartedAtBetween(
                from.atStartOfDay(clock.getZone()).toOffsetDateTime(),
                to.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime());
        CoachMemorySummaryDto coachMemory = coachMemoryService.getCoachMemory();
        Map<LocalDate, List<TrainingPlan>> plansByDate = plans.stream()
                .collect(Collectors.groupingBy(TrainingPlan::getDate, LinkedHashMap::new, Collectors.toList()));
        Map<LocalDate, List<Activity>> activitiesByDate = activities.stream()
                .collect(Collectors.groupingBy(a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate()));
        Map<LocalDate, PlannedDay> projections = planProjectionService.project(from, to, plans, coachMemory);
        // a suggestion the rider already answered is not shown again
        Map<LocalDate, Set<String>> answered = coachMemoryService.answeredSuggestions(from, to);
        Map<UUID, BigDecimal> tss = new HashMap<>(new ActivityLoadService(activityMetricRepository).getLoads(activities));
        Set<UUID> linkedIds = linkedActivityIds(plans);
        List<CalendarDayDto> result = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
            List<TrainingPlan> dailyPlans = plansByDate.getOrDefault(date, List.of());
            List<Activity> dailyActivities = activitiesByDate.getOrDefault(date, List.of());
            List<CalendarSessionDto> sessions = new ArrayList<>();
            for (TrainingPlan plan : dailyPlans) {
                // A date alone cannot match one recording to several scheduled sessions.
                Activity actual = plan.getActualActivityId() != null || dailyPlans.size() == 1
                        ? resolveCalendarActivity(plan, activitiesByDate, linkedIds) : null;
                // a linked ride outside the range (ridden after the last fetched day) has no load in the batch yet
                if (actual != null && !tss.containsKey(actual.getId())) {
                    tss.putAll(new ActivityLoadService(activityMetricRepository).getLoads(List.of(actual)));
                }
                CalendarActivitySummaryDto summary = actual != null ? calendarSummary(actual, tss.get(actual.getId())) : null;
                Double ratio = summary != null && summary.getTss() != null && plan.getPlannedTss() != null
                        && plan.getPlannedTss().signum() > 0
                        ? summary.getTss().divide(plan.getPlannedTss(), 4, RoundingMode.HALF_UP).doubleValue() * 100 : null;
                // Reading the calendar must not replace an immutable scheduled snapshot.
                sessions.add(CalendarSessionDto.builder().planned(trainingPlanService.toDto(plan)).actual(summary).compliance(ratio)
                        .execution(assessExecution(plan, actual, summary, ratio)).build());
            }
            CalendarSessionDto first = sessions.isEmpty() ? null : sessions.getFirst();
            PlannedDay projection = projections.get(date);
            CalendarActivitySummaryDto single = dailyActivities.size() == 1
                    ? calendarSummary(dailyActivities.getFirst(), tss.get(dailyActivities.getFirst().getId())) : null;
            result.add(CalendarDayDto.builder().date(date).sessions(sessions)
                    .activities(dailyActivities.stream().map(a -> calendarSummary(a, tss.get(a.getId()))).toList())
                    .planned(first != null ? first.getPlanned() : null)
                    .actual(first != null ? first.getActual() : single)
                    .compliance(first != null ? first.getCompliance() : null)
                    .execution(first != null ? first.getExecution() : null)
                    .projection(projection != null ? projection.projection() : null)
                    .adjustment(projection != null && projection.adjustment() != null
                            && !answered.getOrDefault(date, Set.of()).contains(projection.adjustment().getType()) ? projection.adjustment() : null).build());
        }
        return result;
    }

    private CalendarActivitySummaryDto calendarSummary(Activity activity, BigDecimal tss) {
        return CalendarActivitySummaryDto.builder().id(activity.getId()).name(activity.getName()).sportType(activity.getSportType())
                .durationMin(activity.getMovingTimeSec() != null ? activity.getMovingTimeSec() / 60 : null)
                .distanceKm(activity.getDistanceM() != null ? activity.getDistanceM().divide(BigDecimal.valueOf(1000), 2, RoundingMode.HALF_UP) : null)
                .tss(tss).build();
    }

    /**
     * The ride of a plan: the linked one wherever it falls (a plan may be ridden on another day), else the one
     * unlinked bike ride of the plan's day; a ride linked to another plan, also one outside the fetched range
     * (plans are linked only together with their run), is never borrowed by the date fallback, nor is a walk or a run.
     */
    private Activity resolveCalendarActivity(TrainingPlan plan, Map<LocalDate, List<Activity>> activitiesByDate, Set<UUID> linkedIds) {
        if (plan.getActualActivityId() != null) {
            return activitiesByDate.values().stream().flatMap(List::stream)
                    .filter(activity -> plan.getActualActivityId().equals(activity.getId()))
                    .findFirst()
                    .or(() -> activityRepository.findById(plan.getActualActivityId()))
                    .orElse(null);
        }
        List<Activity> unlinked = activitiesByDate.getOrDefault(plan.getDate(), List.of()).stream()
                .filter(Activity::isCycling)
                .filter(activity -> !linkedIds.contains(activity.getId()) && !executionRepository.isActivityLinked(activity.getId()))
                .toList();
        return unlinked.size() == 1 ? unlinked.getFirst() : null;
    }

    private static Set<UUID> linkedActivityIds(Collection<TrainingPlan> plans) {
        return plans.stream().map(TrainingPlan::getActualActivityId).filter(Objects::nonNull).collect(Collectors.toSet());
    }

    private TrainingExecutionAssessmentDto assessExecution(TrainingPlan plan, Activity activity, CalendarActivitySummaryDto summary, Double tssCompliance) {
        var execution = plan != null ? executionRepository.findLatestByScheduledWorkoutId(plan.getId()).orElse(null) : null;
        return new TrainingExecutionAssessmentService().assess(plan, activity, summary, tssCompliance, execution);
    }
}
