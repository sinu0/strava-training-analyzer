package pl.strava.analizator.domain.state;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.TreeMap;

/**
 * Deterministic, literature-based training status (no AI). Every signal is smoothed by an EWMA
 * control chart (lambda 0.3) and compared with its smallest worthwhile change (0.3 x SD of its own
 * history, Hopkins). Decision matrix:
 * <ul>
 *   <li>HR at power down + effort perception up -&gt; overreaching suspected (Decroix et al. 2018,
 *       Le Meur et al. 2013, Bellenger et al. 2016)</li>
 *   <li>HR at power down + perception normal/down + performance not down -&gt; positive adaptation
 *       (Lamberts et al. 2011, Buchheit 2014)</li>
 *   <li>HR at power down without any perception data -&gt; unconfirmed (RPE decides)</li>
 *   <li>HR at power up + performance or perception worse -&gt; acute fatigue / illness / heat (Coyle 2001)</li>
 * </ul>
 * A state is confirmed only when two consecutive sessions give the same reading.
 */
public class TrainingStateAssessor {

    public static final String VERSION = "training-state-2";
    static final double LAMBDA = 0.3;
    static final double SWC_FACTOR = 0.3;
    static final int MIN_HISTORY = 8;
    static final int CONFIRM_SESSIONS = 2;

    public List<DailyTrainingState> assess(List<SessionSignals> sessions) {
        Signal cardiac = new Signal();
        Signal rpe = new Signal();
        Signal form = new Signal();
        Signal wellness = new Signal();
        Signal restingHr = new Signal();
        TreeMap<LocalDate, DailyTrainingState> byDay = new TreeMap<>();
        TrainingState previousRaw = null;
        int streak = 0;
        TrainingState confirmed = TrainingState.UNKNOWN;

        for (SessionSignals session : sessions.stream().sorted(Comparator.comparing(SessionSignals::date)).toList()) {
            cardiac.add(session.cardiacCostBpm());
            rpe.add(session.rpeResidual());
            form.add(session.formDeviation());
            wellness.add(session.wellness());
            restingHr.add(session.restingHrBpm());

            List<String> reasons = new ArrayList<>();
            Direction e = cardiac.direction("CARDIAC_COST", reasons);
            Direction r = rpe.direction("RPE", reasons);
            Direction p = form.direction("FORM", reasons);
            Direction w = wellness.direction("WELLNESS", reasons);
            Direction rhr = restingHr.direction("RESTING_HR", reasons);
            Direction perception = perception(r, w, rhr);
            TrainingState raw = classify(e, perception, p);

            // a session without its own cardiac measure (RPE or form only) is no new reading: it neither confirms
            // nor breaks the streak, and the confirmed state carries on
            if (cardiac.measuredNow) {
                streak = raw == previousRaw ? streak + 1 : 1;
                previousRaw = raw;
                if (raw == TrainingState.UNKNOWN) {
                    confirmed = TrainingState.UNKNOWN;
                } else if (streak >= CONFIRM_SESSIONS) {
                    confirmed = raw;
                } else if (confirmed == TrainingState.UNKNOWN) {
                    confirmed = TrainingState.NEUTRAL;
                }
            }
            byDay.put(session.date(), new DailyTrainingState(session.date(), confirmed, raw, cardiac.ewma(), rpe.ewma(),
                    form.ewma(), wellness.ewma(), reasons));
        }
        return new ArrayList<>(byDay.values());
    }

    /**
     * Strain side of the picture: "up" when sessions feel harder than expected, morning wellness is low
     * or morning resting heart rate is elevated (Buchheit 2014).
     */
    static Direction perception(Direction rpe, Direction wellness, Direction restingHr) {
        if (rpe == Direction.UP || wellness == Direction.DOWN || restingHr == Direction.UP) {
            return Direction.UP;
        }
        if (rpe == Direction.UNKNOWN && wellness == Direction.UNKNOWN) {
            return Direction.UNKNOWN;
        }
        return rpe == Direction.DOWN || wellness == Direction.UP ? Direction.DOWN : Direction.SAME;
    }

    static TrainingState classify(Direction cardiac, Direction perception, Direction performance) {
        if (cardiac == Direction.UNKNOWN) {
            return TrainingState.UNKNOWN;
        }
        if (cardiac == Direction.DOWN) {
            if (perception == Direction.UP) {
                return TrainingState.OVERREACHING_SUSPECTED;
            }
            if (perception == Direction.UNKNOWN) {
                return TrainingState.LOWER_HR_UNCONFIRMED;
            }
            return performance == Direction.DOWN ? TrainingState.NEUTRAL : TrainingState.POSITIVE_ADAPTATION;
        }
        if (cardiac == Direction.UP && (performance == Direction.DOWN || perception == Direction.UP)) {
            return TrainingState.ACUTE_FATIGUE;
        }
        return TrainingState.NEUTRAL;
    }

    enum Direction {
        UP, DOWN, SAME, UNKNOWN
    }

    private static final class Signal {
        private final List<Double> history = new ArrayList<>();
        private Double ewma;
        private boolean measuredNow;

        private void add(Double value) {
            measuredNow = value != null && Double.isFinite(value);
            if (!measuredNow) {
                return;
            }
            history.add(value);
            ewma = ewma == null ? value : LAMBDA * value + (1 - LAMBDA) * ewma;
        }

        private Double ewma() {
            return ewma;
        }

        private Direction direction(String name, List<String> reasons) {
            // no value this session: the old average says nothing new about today
            if (!measuredNow || ewma == null || history.size() < MIN_HISTORY) {
                return Direction.UNKNOWN;
            }
            double mean = history.stream().mapToDouble(Double::doubleValue).average().orElse(0);
            double sd = Math.sqrt(history.stream().mapToDouble(v -> Math.pow(v - mean, 2)).sum() / history.size());
            double swc = SWC_FACTOR * sd;
            // an EWMA of lambda 0.3 has SD ~ sqrt(0.3 / 1.7) of the raw signal: compare the shift to that too
            double threshold = Math.max(swc, sd * Math.sqrt(LAMBDA / (2 - LAMBDA)));
            if (ewma - mean >= threshold) {
                reasons.add(name + "_UP");
                return Direction.UP;
            }
            if (ewma - mean <= -threshold) {
                reasons.add(name + "_DOWN");
                return Direction.DOWN;
            }
            return Direction.SAME;
        }
    }
}
