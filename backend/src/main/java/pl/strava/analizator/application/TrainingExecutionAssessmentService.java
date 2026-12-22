package pl.strava.analizator.application;

import pl.strava.analizator.application.dto.CalendarActivitySummaryDto;
import pl.strava.analizator.application.dto.TrainingExecutionAssessmentDto;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.TrainingPlan;
import pl.strava.analizator.domain.model.WorkoutExecution;
import pl.strava.analizator.domain.workout.WorkoutComplianceEvaluator;

/** One assessment for the calendar, weekly goals and execution summary. */
public class TrainingExecutionAssessmentService {
    private final WorkoutComplianceEvaluator evaluator = new WorkoutComplianceEvaluator();

    public TrainingExecutionAssessmentDto assess(TrainingPlan plan, Activity activity,
            CalendarActivitySummaryDto summary, Double tssCompliance, WorkoutExecution execution) {
        if (plan == null || summary == null) return null;
        Double duration = plan.getPlannedDurationMin() != null && plan.getPlannedDurationMin() > 0 && summary.getDurationMin() != null
                ? summary.getDurationMin() * 100.0 / plan.getPlannedDurationMin() : null;
        var compliance = evaluator.evaluate(plan.getWorkoutStepsSnapshot(), plan.getFtpWatts(), activity);
        Integer score = compliance.getScore();
        String availability = compliance.getAvailability().name();
        String reason = compliance.getReason();
        if (execution != null && activity != null && activity.getId().equals(execution.getActivityId())) {
            boolean currentAlgorithm = WorkoutComplianceEvaluator.VERSION.equals(execution.getComplianceAlgorithmVersion());
            score = currentAlgorithm ? execution.getComplianceScore() : null;
            availability = !currentAlgorithm ? "UNKNOWN" : "COMPLETE".equals(execution.getComplianceStatus()) ? "AVAILABLE" : execution.getComplianceStatus();
            reason = !currentAlgorithm ? Lang.of("Wynik legacy wymaga ponownej oceny bieżącym algorytmem.", "This result comes from an older algorithm and has to be rated again.")
                    : score == null ? Lang.of("Ocena wykonania jest niedostępna dla tego nagrania.", "This recording cannot be rated.") : Lang.of("Wspólna ocena zapisanego wykonania.", "Rating of the recorded workout.");
        }
        String outcome = score == null ? "UNKNOWN" : score >= 85 ? "WELL_EXECUTED" : "PARTIAL";
        String label = score == null ? Lang.of("Brak pełnej oceny", "No full rating") : score >= 85 ? Lang.of("Trafiony bodziec", "On target") : Lang.of("Częściowo trafiony", "Partly on target");
        // Aggregate overshoot is an observation, not an invented interval score.
        if ((tssCompliance != null && tssCompliance >= 120) || (duration != null && duration >= 125)) {
            outcome = "TOO_HARD";
            label = Lang.of("Ponad plan", "Above the plan");
        }
        return TrainingExecutionAssessmentDto.builder().outcome(outcome).label(label).description(reason)
                .availability(availability).algorithmVersion(WorkoutComplianceEvaluator.VERSION).score(score)
                .tssCompliance(tssCompliance).durationCompliance(duration)
                .intervalCompliance(score != null ? score.doubleValue() : null).zoneCompliance(score != null ? score.doubleValue() : null)
                .stimulusMatch(score != null && score >= 85)
                .primaryLimiter(score == null ? "UNKNOWN" : score >= 85 ? "ON_TARGET" : "EXECUTION")
                .nextDayAdvice(score == null ? Lang.of("Nie wyciągaj wniosków o intensywności z brakujących danych. Uzupełnij odczucia.", "Missing data says nothing about the intensity. Rate how it felt.")
                        : Lang.of("Uwzględnij ocenę i aktualną regenerację przy następnej sesji.", "Consider this rating and your recovery at the next session.")).build();
    }
}
