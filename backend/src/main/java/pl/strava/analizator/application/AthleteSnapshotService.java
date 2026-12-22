package pl.strava.analizator.application;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.preferences.application.TrainingPreferencesService;
import pl.strava.analizator.health.application.HealthService;
import pl.strava.analizator.domain.model.DataAvailability;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.AthleteSnapshot;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.TrainingPlanStatus;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.TrainingPlanRepository;
import pl.strava.analizator.domain.port.CoachingFeedbackRepository;

@Service @RequiredArgsConstructor
public class AthleteSnapshotService {
    private final Clock clock;
    private final TrainingPreferencesService preferences;
    private final TrainingLoadService trainingLoad;
    private final HealthService health;
    private final AthleteProfileRepository profiles;
    private final TrainingPlanRepository plans;
    private final CoachingFeedbackRepository feedback;
    private final pl.strava.analizator.domain.port.ActivityRepository activities;
    private final pl.strava.analizator.domain.port.DailySummaryRepository dailySummaries;
    private final PlanDayCompletion planCompletion;

    public AthleteSnapshot today() {
        LocalDate date = LocalDate.now(clock);
        var settings = preferences.get();
        var profile = profiles.findFirst().orElse(null);
        var load = trainingLoad.getLoad(date.minusDays(41), date);
        var latest = load.getPoints().stream().filter(TrainingLoadService::complete).reduce((a,b) -> b).orElse(null);
        var recovery = health.getRecoveryStatus(date);
        List<TrainingPlan> todayPlans = plans.findByDateRange(date, date);
        Integer checkIn = dailySummaries.findByDate(date).map(pl.strava.analizator.domain.model.DailySummary::checkInAdjustment).orElse(null);
        var recent = feedback.findBetween(date.minusDays(14).atStartOfDay(clock.getZone()).toInstant(), clock.instant());
        // rides only: a gym session or a dog walk is not today's training and does not use up the riding time
        var completedActivities = activities.findByStartedAtBetween(date.atStartOfDay(clock.getZone()).toOffsetDateTime(), java.time.OffsetDateTime.now(clock))
                .stream().filter(pl.strava.analizator.domain.model.Activity::isCycling).toList();
        var planned = todayPlans.stream().filter(p -> p.getActualActivityId() == null
                        && (p.getStatus() == TrainingPlanStatus.PLANNED || p.getStatus() == TrainingPlanStatus.PARTIAL))
                .findFirst().orElse(null);
        if (planned != null && planCompletion.doneByTheDaysRide(date)) planned = null;
        Integer available = settings.getAvailableMinutes().get(date.getDayOfWeek().name());
        if (available != null) available = Math.max(0, available - completedActivities.stream()
                .map(a -> a.getMovingTimeSec()).filter(Objects::nonNull).mapToInt(Integer::intValue).sum() / 60);
        var rpe = recent.stream().map(f -> f.getRpe()).filter(Objects::nonNull).mapToInt(Integer::intValue).average();
        List<String> gaps = new ArrayList<>();
        if (latest == null || latest.getDate().isBefore(date.minusDays(1))) gaps.add(Lang.of("Brak aktualnego obciążenia; sprawdź synchronizację i przeliczenia.", "No current load; check the sync and recalculation."));
        if (load.getAvailability() != DataAvailability.AVAILABLE) gaps.add(Lang.of("Niepełne pokrycie historii obciążenia.", "The load history has gaps."));
        if (recovery == null || recovery.availability() != DataAvailability.AVAILABLE) gaps.add(Lang.of("Brak pełnych danych regeneracji.", "Recovery data is incomplete."));
        if (profile == null || !profile.hasFtp()) gaps.add(Lang.of("Brak potwierdzonego FTP w profilu.", "The profile has no confirmed FTP."));
        if (settings.getGoalType() == null) gaps.add(Lang.of("Cel treningowy nie został ustawiony.", "No training goal is set."));
        boolean blocked = settings.getConstraints().stream().anyMatch(c -> !date.isBefore(c.getFrom()) && !date.isAfter(c.getTo()) && "BLOCKED".equals(c.getType()));
        boolean returning = settings.getConstraints().stream().anyMatch(c -> !date.isBefore(c.getFrom()) && !date.isAfter(c.getTo()) && "RETURN_TO_TRAINING".equals(c.getType()));
        return AthleteSnapshot.builder().date(date).timezone(clock.getZone().getId())
                .ftpWatts(profile != null && profile.hasFtp() ? profile.getFtpWatts().intValue() : null)
                .availableMinutes(available).environment(settings.getEnvironment())
                .ctl(latest != null ? latest.getCtl().doubleValue() : null).atl(latest != null ? latest.getAtl().doubleValue() : null)
                .form(latest != null ? latest.getTsb().doubleValue() : null).loadAsOf(load.getAsOf())
                .recoveryScore(recoveryScore(recovery, checkIn))
                .goalType(settings.getGoalType()).goalTarget(settings.getTargetValue()).goalDeadline(settings.getDeadline())
                .plannedWorkoutId(planned != null ? planned.getId() : null).plannedType(planned != null ? planned.getPlannedType() : null)
                .plannedDurationMinutes(planned != null ? planned.getPlannedDurationMin() : null)
                .plannedTss(planned != null && planned.getPlannedTss() != null ? planned.getPlannedTss().doubleValue() : null)
                .blocked(blocked).returnToTraining(returning).alreadyCompletedToday(!completedActivities.isEmpty() || todayPlans.stream().anyMatch(p -> p.getActualActivityId() != null || p.getStatus() == TrainingPlanStatus.COMPLETED))
                .recentAverageRpe(rpe.isPresent() ? rpe.getAsDouble() : null).feedbackCount(recent.size()).dataGaps(List.copyOf(gaps)).build();
    }

    /**
     * Device recovery plus today's check-in, with the same points the readiness score adds; without device data the
     * check-in alone moves a neutral 50 (the worst answers give 30, under the coach's REST line of 35).
     */
    private static Integer recoveryScore(HealthService.RecoveryStatus recovery, Integer checkIn) {
        Integer device = recovery != null && DataAvailability.AVAILABLE == recovery.availability() ? recovery.score() : null;
        if (checkIn == null) return device;
        return Math.max(0, Math.min(100, (device != null ? device : 50) + checkIn));
    }
}
