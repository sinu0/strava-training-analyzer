package pl.strava.analizator.application;

import pl.strava.analizator.domain.model.DataAvailability;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Objects;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.WeeklyReviewDto;
import pl.strava.analizator.domain.model.TrainingDecisionEngine;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.CoachingFeedbackRepository;

@Service @RequiredArgsConstructor
public class WeeklyReviewService {
    private final Clock clock;
    private final TrainingPlanRepository plans;
    private final ActivityRepository activities;
    private final CoachingFeedbackRepository feedback;
    private final pl.strava.analizator.domain.port.WorkoutExecutionRepository executions;

    public WeeklyReviewDto review(LocalDate from) {
        LocalDate to = from.plusDays(6);
        if (from.isAfter(LocalDate.now(clock))) throw new IllegalArgumentException("Review wymaga rozpoczętego tygodnia");
        var scheduled = plans.findByDateRange(from, to);
        var start = from.atStartOfDay(clock.getZone()).toOffsetDateTime();
        var end = to.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
        // planned sessions are rides: gym sessions and walks are not compared with them
        var rides = activities.findByStartedAtBetween(start, end).stream().filter(pl.strava.analizator.domain.model.Activity::isCycling).toList();
        // as the calendar: a ride linked to a plan or a player run is not the date fallback's to borrow
        var linked = scheduled.stream().map(p -> p.getActualActivityId()).filter(Objects::nonNull).collect(java.util.stream.Collectors.toSet());
        var ridesByDay = rides.stream().filter(a -> a.getStartedAt() != null)
                .filter(a -> !linked.contains(a.getId()) && !executions.isActivityLinked(a.getId())).collect(java.util.stream.Collectors.groupingBy(
                a -> a.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate(), java.util.stream.Collectors.counting()));
        var plansByDay = scheduled.stream().collect(java.util.stream.Collectors.groupingBy(p -> p.getDate(), java.util.stream.Collectors.counting()));
        var responses = feedback.findBetween(start.toInstant(), end.toInstant().isAfter(clock.instant()) ? clock.instant() : end.toInstant());
        // the calendar's rule too: the day's only plan is done by the day's only ride, even when ridden outdoors or on Zwift
        int completed = (int) scheduled.stream().filter(p -> p.getActualActivityId() != null || p.getStatus() == TrainingPlanStatus.COMPLETED
                || (p.getStatus() != TrainingPlanStatus.SKIPPED && plansByDay.get(p.getDate()) == 1 && ridesByDay.getOrDefault(p.getDate(), 0L) == 1)).count();
        var rpe = responses.stream().map(r -> r.getRpe()).filter(Objects::nonNull).mapToInt(Integer::intValue).average();
        var reasons = new ArrayList<String>();
        if (scheduled.isEmpty()) reasons.add("Brak planu: nie oceniono zgodności wykonania.");
        if (rpe.isEmpty()) reasons.add("Brak odczuć po treningach: reakcja na obciążenie jest nieznana.");
        boolean plannedDurationKnown = scheduled.stream().allMatch(p -> p.getPlannedDurationMin() != null);
        boolean actualDurationKnown = rides.stream().allMatch(a -> a.getMovingTimeSec() != null);
        if (!plannedDurationKnown || !actualDurationKnown) reasons.add("Brak czasu części sesji: nie podano pozornej sumy minut.");
        if (!to.isBefore(LocalDate.now(clock))) reasons.add("Tydzień jest w toku; nie oceniono jeszcze niewykonanych sesji.");
        String advice = rpe.isPresent() && rpe.getAsDouble() >= 8
                ? "Zgłoszony wysiłek był wysoki. Przy następnym treningu ogranicz intensywność i sprawdź regenerację."
                : "Utrzymaj zaplanowaną dostępność; nie nadrabiaj opuszczonych sesji przez kumulowanie obciążenia.";
        return WeeklyReviewDto.builder().from(from).to(to).plannedSessions(scheduled.size()).completedSessions(completed)
                .activityCount(rides.size()).plannedMinutes(plannedDurationKnown ? scheduled.stream().mapToInt(p -> p.getPlannedDurationMin()).sum() : null)
                .actualMinutes(actualDurationKnown ? rides.stream().mapToInt(a -> a.getMovingTimeSec()).sum()/60 : null)
                .completionRatio(scheduled.isEmpty() ? null : completed/(double)scheduled.size())
                .averageRpe(rpe.isPresent() ? rpe.getAsDouble() : null).feedbackCount((int)responses.stream().filter(r -> r.getRpe() != null).count())
                .availability(reasons.isEmpty() ? DataAvailability.AVAILABLE : DataAvailability.PARTIAL).algorithmVersion(TrainingDecisionEngine.VERSION)
                .recommendation(advice).reasons(reasons).build();
    }
}
