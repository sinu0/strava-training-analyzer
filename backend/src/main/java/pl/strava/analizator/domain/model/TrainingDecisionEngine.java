package pl.strava.analizator.domain.model;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import pl.strava.analizator.domain.i18n.Lang;

/** Deterministic policy; it never fills missing measurements with population averages. */
public class TrainingDecisionEngine {
    public static final String VERSION = "coaching-policy-1";
    private static final DateTimeFormatter DEADLINE = DateTimeFormatter.ofPattern("d.MM.yyyy");
    private static final Set<String> HARD = Set.of("TEMPO", "SWEET_SPOT", "THRESHOLD", "VO2MAX", "ANAEROBIC", "SPRINT");

    /** Reasons are shown to the user: codes read as words, same wording as the training-context form. */
    private static String environmentLabel(String code) {
        return switch (code) {
            case "MIXED" -> Lang.of("dowolnie", "anywhere");
            case "INDOOR" -> Lang.of("trenażer", "trainer");
            case "OUTDOOR" -> Lang.of("na zewnątrz", "outdoors");
            default -> code;
        };
    }

    public TrainingDecision decide(AthleteSnapshot s) {
        List<String> reasons = new ArrayList<>(s.getDataGaps());
        if (s.getGoalType() != null) reasons.add(Lang.of("Cel treningowy: ", "Training goal: ") + s.getGoalType().label() + (s.getGoalDeadline() != null ? Lang.of(", termin ", ", due ") + s.getGoalDeadline().format(DEADLINE) : "") + ".");
        if (s.getEnvironment() != null) reasons.add(Lang.of("Preferowane środowisko: ", "Preferred place: ") + environmentLabel(s.getEnvironment()) + ".");
        var result = TrainingDecision.builder().asOf(s.getDate()).plannedWorkoutId(s.getPlannedWorkoutId());
        if (s.isBlocked()) {
            reasons.add(Lang.of("Dzień wyłączony z treningu w Twoim kalendarzu.", "Your calendar has no training on this day."));
            return result.decision("REST").confidence("HIGH").description(Lang.of("Odpoczynek zgodnie z dostępnością i ograniczeniami.", "Rest, following your availability and limits.")).reasons(reasons).build();
        }
        // before the 0-minutes rule: a ride that used up the day's time is "done", not "day blocked in the calendar"
        if (s.isAlreadyCompletedToday() && s.getPlannedWorkoutId() == null) {
            reasons.add(Lang.of("Dzisiejszy trening jest już zapisany; brak kolejnej zaplanowanej sesji.", "Today's workout is already recorded; no other session is planned."));
            return result.decision("REST").confidence("MEDIUM").description(Lang.of("Trening wykonany. Uzupełnij odczucia i regenerację.", "Workout done. Rate how it felt and look after recovery.")).reasons(reasons).build();
        }
        if (Integer.valueOf(0).equals(s.getAvailableMinutes())) {
            reasons.add(Lang.of("Dzień wyłączony z treningu w Twoim kalendarzu.", "Your calendar has no training on this day."));
            return result.decision("REST").confidence("HIGH").description(Lang.of("Odpoczynek zgodnie z dostępnością i ograniczeniami.", "Rest, following your availability and limits.")).reasons(reasons).build();
        }
        if (s.getAvailableMinutes() == null) {
            reasons.add(Lang.of("Ustaw dostępny czas w kontekście treningowym.", "Set the time you have in the training context."));
            return result.decision("NEEDS_INPUT").confidence("LOW").description(Lang.of("Brakuje informacji o dostępnym czasie.", "The time you have is not set.")).reasons(reasons).build();
        }
        if (s.getRecoveryScore() != null && s.getRecoveryScore() < 35) {
            reasons.add(Lang.of("Niska regeneracja (dane z urządzenia i poranny check-in).", "Low recovery (device data and the morning check-in)."));
            return result.decision("REST").confidence("MEDIUM").description(Lang.of("Odpoczynek; ponownie oceń samopoczucie przed treningiem.", "Rest; check how you feel again before training.")).reasons(reasons).build();
        }
        boolean limited = !s.getDataGaps().isEmpty() || s.isReturnToTraining()
                || (s.getRecentAverageRpe() != null && s.getRecentAverageRpe() >= 8)
                || (s.getForm() != null && s.getForm() < -20);
        String type = s.getPlannedType() != null ? s.getPlannedType() : "ENDURANCE";
        int duration = Math.min(s.getAvailableMinutes(), s.getPlannedDurationMinutes() != null
                ? s.getPlannedDurationMinutes() : s.getAvailableMinutes());
        // before the cap: a hard session without FTP becomes a limited one, with the 45 min cap and its reason
        if (HARD.contains(type) && s.getFtpWatts() == null) limited = true;
        if (limited) {
            type = "ENDURANCE";
            duration = Math.min(duration, 45);
            reasons.add(Lang.of("Ograniczono sesję do spokojnego wysiłku z powodu niepełnych danych, obciążenia lub ograniczeń.", "The session is limited to an easy effort because of incomplete data, load or your limits."));
        }
        if (duration < 15) {
            reasons.add(Lang.of("Dostępny czas jest krótszy niż 15 minut.", "You have less than 15 minutes."));
            return result.decision("REST").confidence("MEDIUM").description(Lang.of("Odpoczynek lub krótka aktywność według samopoczucia.", "Rest or a short activity, as you feel.")).reasons(reasons).build();
        }
        Double tss = !limited && s.getPlannedTss() != null && s.getPlannedDurationMinutes() != null
                && s.getPlannedDurationMinutes() == duration ? s.getPlannedTss() : null;
        reasons.add(s.getPlannedWorkoutId() != null ? Lang.of("Uwzględniono dzisiejszy plan i jego niezmienny snapshot.", "Based on today's plan as it was saved.") : Lang.of("Brak zaplanowanej sesji: spokojny trening w dostępnym czasie.", "No planned session: an easy workout in the time you have."));
        return result.decision("TRAIN").sessionType(type).durationMinutes(duration).targetTss(tss)
                .confidence(limited ? "LOW" : "MEDIUM")
                .description(limited ? Lang.of("Spokojny wysiłek w tempie rozmowy, jeśli samopoczucie na to pozwala. Przerwij przy pogorszeniu samopoczucia.", "An easy effort at talking pace, if you feel up to it. Stop if you feel worse.")
                        : Lang.of("Wykonaj sesję zgodnie z planem i aktualnym samopoczuciem.", "Do the session as planned, adjusted to how you feel."))
                .reasons(List.copyOf(reasons)).build();
    }
}
