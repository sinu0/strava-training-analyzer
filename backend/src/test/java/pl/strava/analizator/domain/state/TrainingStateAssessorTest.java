package pl.strava.analizator.domain.state;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.state.TrainingStateAssessor.Direction;

class TrainingStateAssessorTest {

    private static final LocalDate START = LocalDate.of(2026, 3, 1);
    private final TrainingStateAssessor assessor = new TrainingStateAssessor();

    @Test
    void decisionMatrixFollowsTheLiterature() {
        assertThat(TrainingStateAssessor.classify(Direction.DOWN, Direction.UP, Direction.SAME))
                .isEqualTo(TrainingState.OVERREACHING_SUSPECTED);
        assertThat(TrainingStateAssessor.classify(Direction.DOWN, Direction.SAME, Direction.SAME))
                .isEqualTo(TrainingState.POSITIVE_ADAPTATION);
        assertThat(TrainingStateAssessor.classify(Direction.DOWN, Direction.UNKNOWN, Direction.SAME))
                .isEqualTo(TrainingState.LOWER_HR_UNCONFIRMED);
        assertThat(TrainingStateAssessor.classify(Direction.UP, Direction.SAME, Direction.DOWN))
                .isEqualTo(TrainingState.ACUTE_FATIGUE);
        assertThat(TrainingStateAssessor.classify(Direction.UP, Direction.SAME, Direction.SAME))
                .isEqualTo(TrainingState.NEUTRAL);
        assertThat(TrainingStateAssessor.classify(Direction.UNKNOWN, Direction.UP, Direction.DOWN))
                .isEqualTo(TrainingState.UNKNOWN);
    }

    @Test
    void lowerHeartRateWithHarderSessionsIsConfirmedOverreaching() {
        List<SessionSignals> sessions = baseline();
        for (int i = 0; i < 4; i++) {
            sessions.add(session(20 + i, -8.0, 2.5, 0.0));
        }

        List<DailyTrainingState> states = assessor.assess(sessions);

        DailyTrainingState last = states.get(states.size() - 1);
        assertThat(last.state()).isEqualTo(TrainingState.OVERREACHING_SUSPECTED);
        assertThat(last.reasons()).contains("CARDIAC_COST_DOWN", "RPE_UP");
    }

    @Test
    void aSessionWithoutHeartRateDoesNotConfirmTheStateOfTheOneBefore() {
        List<SessionSignals> sessions = baseline();
        sessions.add(session(20, -8.0, 2.5, 0.0)); // one measured reading of overreaching
        sessions.add(session(21, null, 2.5, null)); // RPE only: no second reading

        DailyTrainingState last = last(assessor.assess(sessions));

        // the RPE-only day has no entry of its own: the last entry is the single reading, not confirmed
        assertThat(last.date()).isEqualTo(START.plusDays(20));
        assertThat(last.state()).isNotEqualTo(TrainingState.OVERREACHING_SUSPECTED);
        assertThat(last.rawState()).isEqualTo(TrainingState.OVERREACHING_SUSPECTED);
    }

    @Test
    void lowerHeartRateWithNormalEffortIsAdaptation() {
        List<SessionSignals> sessions = baseline();
        for (int i = 0; i < 4; i++) {
            sessions.add(session(20 + i, -8.0, 0.0, 0.02));
        }

        assertThat(last(assessor.assess(sessions)).state()).isEqualTo(TrainingState.POSITIVE_ADAPTATION);
    }

    @Test
    void higherHeartRateWithWorsePerformanceIsAcuteFatigue() {
        List<SessionSignals> sessions = baseline();
        for (int i = 0; i < 4; i++) {
            sessions.add(session(20 + i, 9.0, 0.0, -0.08));
        }

        assertThat(last(assessor.assess(sessions)).state()).isEqualTo(TrainingState.ACUTE_FATIGUE);
    }

    @Test
    void aSingleOddSessionIsNotConfirmed() {
        List<SessionSignals> sessions = baseline();
        sessions.add(session(20, -12.0, 3.0, 0.0));

        DailyTrainingState last = last(assessor.assess(sessions));

        assertThat(last.rawState()).isEqualTo(TrainingState.OVERREACHING_SUSPECTED);
        assertThat(last.state()).isEqualTo(TrainingState.NEUTRAL);
    }

    @Test
    void withoutHeartRateModelTheStateIsUnknown() {
        List<SessionSignals> sessions = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            sessions.add(new SessionSignals(UUID.randomUUID(), START.plusDays(i), null, 1.0, 0.0, 0.0));
        }

        assertThat(assessor.assess(sessions)).isEmpty();
    }

    @Test
    void theSameReadingBeforeAndAfterALongBreakIsNotConfirmed() {
        List<SessionSignals> sessions = baseline();
        sessions.add(session(20, -8.0, 0.0, 0.02));
        sessions.add(session(20 + TrainingStateAssessor.BREAK_DAYS + 5, -8.0, 0.0, 0.02));

        assertThat(last(assessor.assess(sessions)).state()).isEqualTo(TrainingState.UNKNOWN);
    }

    @Test
    void lowerHeartRateWithoutRpeStaysUnconfirmedWhateverTheCheckIn() {
        List<SessionSignals> sessions = baseline();
        for (int i = 0; i < 4; i++) {
            sessions.add(new SessionSignals(UUID.randomUUID(), START.plusDays(20 + i), -8.0, null, 0.02, 1.0));
        }

        assertThat(last(assessor.assess(sessions)).state()).isEqualTo(TrainingState.LOWER_HR_UNCONFIRMED);
    }

    private static List<SessionSignals> baseline() {
        List<SessionSignals> sessions = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            double wiggle = i % 2 == 0 ? 1.0 : -1.0;
            sessions.add(session(i, wiggle * 2, wiggle * 0.4, wiggle * 0.01));
        }
        return sessions;
    }

    private static SessionSignals session(int day, Double cardiac, Double rpe, Double form) {
        return new SessionSignals(UUID.randomUUID(), START.plusDays(day), cardiac, rpe, form, null);
    }

    private static DailyTrainingState last(List<DailyTrainingState> states) {
        return states.get(states.size() - 1);
    }

    @Test
    void elevatedRestingHeartRateCountsAsStrain() {
        assertThat(TrainingStateAssessor.perception(Direction.UNKNOWN, Direction.UNKNOWN, Direction.UP)).isEqualTo(Direction.UP);
        assertThat(TrainingStateAssessor.perception(Direction.SAME, Direction.UNKNOWN, Direction.SAME)).isEqualTo(Direction.SAME);

        List<SessionSignals> sessions = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            double wiggle = i % 2 == 0 ? 1.0 : -1.0;
            sessions.add(new SessionSignals(UUID.randomUUID(), START.plusDays(i), wiggle * 2, null, wiggle * 0.01, null, 50 + wiggle));
        }
        for (int i = 0; i < 4; i++) {
            sessions.add(new SessionSignals(UUID.randomUUID(), START.plusDays(20 + i), 9.0, null, 0.0, null, 58.0));
        }

        DailyTrainingState last = last(assessor.assess(sessions));

        assertThat(last.state()).isEqualTo(TrainingState.ACUTE_FATIGUE);
        assertThat(last.reasons()).contains("RESTING_HR_UP");
    }
}
