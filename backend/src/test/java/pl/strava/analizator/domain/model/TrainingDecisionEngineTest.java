package pl.strava.analizator.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class TrainingDecisionEngineTest {
    private final TrainingDecisionEngine engine = new TrainingDecisionEngine();

    @Test void missingRecoveryAndLoadCannotRecommendThreshold() {
        var snapshot = AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).availableMinutes(90)
                .ftpWatts(230).plannedType("THRESHOLD").plannedDurationMinutes(90)
                .dataGaps(List.of("Brak obciążenia", "Brak regeneracji")).build();
        var result = engine.decide(snapshot);
        assertThat(result.getSessionType()).isEqualTo("ENDURANCE");
        assertThat(result.getDurationMinutes()).isLessThanOrEqualTo(45);
        assertThat(result.getTargetTss()).isNull();
        assertThat(result.getConfidence()).isEqualTo("LOW");
    }

    @Test void aHardSessionWithoutFtpIsCappedLikeAnyLimitedOne() {
        var result = engine.decide(AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).availableMinutes(90)
                .plannedType("THRESHOLD").plannedDurationMinutes(90).dataGaps(List.of()).build());
        assertThat(result.getSessionType()).isEqualTo("ENDURANCE");
        assertThat(result.getDurationMinutes()).isEqualTo(45);
        assertThat(result.getReasons()).anyMatch(reason -> reason.startsWith("Ograniczono sesję"));
    }
    @Test void unspecifiedAvailabilityRequiresInputInsteadOfInventingNinetyMinutes() {
        var result = engine.decide(AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).dataGaps(List.of()).build());
        assertThat(result.getDecision()).isEqualTo("NEEDS_INPUT");
        assertThat(result.getDurationMinutes()).isNull();
    }

    @Test void aRideThatUsedUpTheDaysTimeIsDoneNotABlockedDay() {
        var result = engine.decide(AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).availableMinutes(0)
                .alreadyCompletedToday(true).dataGaps(List.of()).build());
        assertThat(result.getDecision()).isEqualTo("REST");
        assertThat(result.getDescription()).startsWith("Trening wykonany");
        assertThat(result.getReasons()).noneMatch(reason -> reason.contains("wyłączony"));
    }

    @Test void userConstraintWinsOverGoodNumbersAndPlannedIntervals() {
        var result = engine.decide(AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).availableMinutes(90)
                .blocked(true).plannedType("THRESHOLD").dataGaps(List.of()).build());
        assertThat(result.getDecision()).isEqualTo("REST");
        assertThat(result.getSessionType()).isNull();
    }

    @Test void recentDifficultFeedbackAndReturnModeLimitIntensity() {
        var result = engine.decide(AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).availableMinutes(90)
                .ftpWatts(230).returnToTraining(true).recentAverageRpe(9.0)
                .plannedType("THRESHOLD").plannedDurationMinutes(90).dataGaps(List.of()).build());
        assertThat(result.getSessionType()).isEqualTo("ENDURANCE");
        assertThat(result.getDurationMinutes()).isLessThanOrEqualTo(45);
    }

    @Test void reasonsNameTheGoalAndEnvironmentInWordsNotCodes() {
        var result = engine.decide(AthleteSnapshot.builder().date(LocalDate.of(2026,9,5)).goalType(pl.strava.analizator.domain.model.GoalType.CONSISTENCY).goalDeadline(LocalDate.of(2027, 2, 26))
                .environment("INDOOR").dataGaps(List.of()).build());
        assertThat(result.getReasons()).contains("Cel treningowy: regularność, termin 26.02.2027.", "Preferowane środowisko: trenażer.");
        assertThat(String.join(" ", result.getReasons())).doesNotContain("CONSISTENCY", "INDOOR");
    }
}
