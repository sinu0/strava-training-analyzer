package pl.strava.analizator.domain.state;

import java.time.LocalDate;
import java.util.List;

/**
 * Assessed state after the sessions of one day. {@code state} is confirmed (the same raw state on two
 * consecutive sessions); {@code rawState} is the latest single-session reading. EWMA values are the
 * smoothed signals; {@code reasons} name the signal directions that led to the state.
 */
public record DailyTrainingState(LocalDate date, TrainingState state, TrainingState rawState, Double cardiacCostEwma,
                                 Double rpeResidualEwma, Double formEwma, Double wellnessEwma, List<String> reasons) {
}
