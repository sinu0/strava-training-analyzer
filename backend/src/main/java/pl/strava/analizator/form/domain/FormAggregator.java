package pl.strava.analizator.form.domain;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;

/**
 * Turns per-effort model residuals into ride and day form scores (version 2).
 *
 * <ul>
 *   <li>Ride index = shrunk weighted mean of effort residuals. An effort with both residuals uses their
 *       trust-weighted average: on the athlete's data this was more persistent day-to-day (0.16 vs 0.06)
 *       and more reliable (split-half 0.92 vs 0.88) than judging power alone, because segment-average
 *       HR lags power; physiological efficiency from power is measured by the HR model instead.
 *       Rides without measured power get capped confidence (drafting and wind are not separated).</li>
 *   <li>Effort weight = inverse noise of its duration x half when the segment has no history
 *       (x power trust when power is its only residual).</li>
 *   <li>Norm (trend) and spread only use earlier days. Deviations are centred on the usual deviation;
 *       a day is GOOD/BAD only when it exceeds one spread (z) and both the smallest worthwhile change
 *       (0.3 x day-to-day SD) and its own measurement error (Hopkins).</li>
 *   <li>After more than {@link #BREAK_DAYS} without rides the norm restarts (detraining, Mujika &amp; Padilla 2000).</li>
 * </ul>
 */
public class FormAggregator {

    public static final String VERSION = "form-aggregator-4";
    static final double EFFORT_WEIGHT = 1.0;
    static final double NO_HISTORY_FACTOR = 0.5;
    static final double SHRINK_K = 2.0;
    static final double MIN_WEIGHT = 1.5;
    static final int TREND_WINDOW_DAYS = 90;
    static final int MIN_TREND_DAYS = 3;
    static final int MIN_SPREAD_DAYS = 8;
    static final double MIN_SPREAD = 0.01;
    static final double CLASS_THRESHOLD = 1.0;
    static final double SWC_FACTOR = 0.3;
    static final int BREAK_DAYS = 28;
    static final double SPEED_ONLY_MAX_CONFIDENCE = 0.5;
    private static final double CONFIDENCE_K = 4.0;
    private static final double MAD_TO_SD = 1.4826;
    /** Residual SD per effort duration measured on the athlete's data (2026-09 validation). */
    private static final double REFERENCE_SD = 0.20;

    public FormScores aggregate(List<EffortResidual> residuals) {
        return aggregate(residuals, java.util.Set.of());
    }

    /**
     * {@code rideDays}: days with any cycling ride, trainer included. Form is scored only from outdoor segments, so
     * without them a trainer-only winter read as a break (detraining) and restarted the norm.
     */
    public FormScores aggregate(List<EffortResidual> residuals, java.util.Set<LocalDate> rideDays) {
        TreeSet<LocalDate> activeDays = new TreeSet<>(rideDays);
        Map<UUID, RideAccumulator> rides = new LinkedHashMap<>();
        for (EffortResidual residual : residuals) {
            rides.computeIfAbsent(residual.activityId(), id -> new RideAccumulator(id, residual.date())).add(residual);
        }

        TreeMap<LocalDate, List<RideAccumulator>> ridesByDay = new TreeMap<>();
        rides.values().forEach(ride -> ridesByDay.computeIfAbsent(ride.date, date -> new ArrayList<>()).add(ride));

        List<DailyFormScore> days = new ArrayList<>();
        Map<LocalDate, Baseline> baselines = new LinkedHashMap<>();
        List<DayPoint> history = new ArrayList<>();
        List<Double> priorDeviations = new ArrayList<>();
        LocalDate lastScored = null;

        for (Map.Entry<LocalDate, List<RideAccumulator>> entry : ridesByDay.entrySet()) {
            LocalDate date = entry.getKey();
            boolean afterBreak = lastScored != null && longestGap(activeDays, lastScored, date) > BREAK_DAYS;
            if (afterBreak) {
                // the whole norm restarts (Mujika & Padilla): the pre-break spread and centre judged new days too
                history.clear();
                priorDeviations.clear();
            }
            Baseline baseline = new Baseline(trend(history, date), spread(priorDeviations), centre(priorDeviations),
                    smallestWorthwhileChange(history), afterBreak);
            baselines.put(date, baseline);

            double weight = 0;
            double weighted = 0;
            double errorSquares = 0;
            boolean anyError = false;
            boolean allSpeedOnly = true;
            int efforts = 0;
            for (RideAccumulator ride : entry.getValue()) {
                efforts += ride.effortCount();
                Double index = ride.index();
                if (index != null) {
                    weight += ride.weight();
                    weighted += ride.weight() * index;
                    Double error = ride.standardError();
                    if (error != null) {
                        errorSquares += Math.pow(ride.weight() * error, 2);
                        anyError = true;
                    }
                    allSpeedOnly &= ride.speedOnly();
                }
            }
            Double dayIndex = weight > 0 ? weighted / weight : null;
            Double dayError = anyError && weight > 0 ? Math.sqrt(errorSquares) / weight : null;
            double confidence = cap(confidence(weight), weight > 0 && allSpeedOnly);
            days.add(new DailyFormScore(date, dayIndex, baseline.trend(), deviation(dayIndex, baseline),
                    zScore(dayIndex, baseline), classify(dayIndex, weight, dayError, baseline), confidence,
                    entry.getValue().size(), efforts, afterBreak));

            if (dayIndex != null) {
                if (baseline.trend() != null) {
                    priorDeviations.add(dayIndex - baseline.trend());
                }
                history.add(new DayPoint(date, dayIndex, weight));
                lastScored = date;
            }
        }

        List<ActivityFormScore> activities = rides.values().stream()
                .sorted(Comparator.comparing((RideAccumulator ride) -> ride.date))
                .map(ride -> {
                    Baseline baseline = baselines.get(ride.date);
                    Double index = ride.index();
                    return new ActivityFormScore(ride.activityId, ride.date, index, baseline.trend(),
                            deviation(index, baseline), zScore(index, baseline),
                            classify(index, ride.weight(), ride.standardError(), baseline),
                            cap(confidence(ride.weight()), ride.speedOnly()), ride.weight(), ride.effortCount(),
                            baseline.afterBreak());
                })
                .toList();

        return new FormScores(activities, days);
    }

    /** Inverse-variance weight of an effort relative to a long (&ge; 3 min) effort, at most 1. */
    static double durationWeight(int durationSec) {
        double sd = durationSec < 60 ? 0.258 : durationSec < 180 ? 0.234 : durationSec < 600 ? 0.200 : 0.203;
        return Math.min(1.0, Math.pow(REFERENCE_SD / sd, 2));
    }

    private static Double trend(List<DayPoint> history, LocalDate date) {
        LocalDate windowStart = date.minusDays(TREND_WINDOW_DAYS);
        List<DayPoint> window = history.stream().filter(point -> !point.date().isBefore(windowStart)).toList();
        List<DayPoint> source = window.size() >= MIN_TREND_DAYS ? window : history;
        if (source.size() < MIN_TREND_DAYS) {
            return null;
        }
        double weight = 0;
        double weighted = 0;
        for (DayPoint point : source) {
            weight += point.weight();
            weighted += point.weight() * point.index();
        }
        return weight > 0 ? weighted / weight : null;
    }

    private static Double spread(List<Double> deviations) {
        if (deviations.size() < MIN_SPREAD_DAYS) {
            return null;
        }
        double median = median(deviations);
        List<Double> absolute = deviations.stream().map(value -> Math.abs(value - median)).toList();
        return Math.max(MIN_SPREAD, MAD_TO_SD * median(absolute));
    }

    private static double centre(List<Double> deviations) {
        return deviations.size() >= MIN_SPREAD_DAYS ? median(deviations) : 0.0;
    }

    private static Double smallestWorthwhileChange(List<DayPoint> history) {
        if (history.size() < MIN_TREND_DAYS) {
            return null;
        }
        double mean = history.stream().mapToDouble(DayPoint::index).average().orElse(0);
        double variance = history.stream().mapToDouble(point -> Math.pow(point.index() - mean, 2)).sum() / history.size();
        return SWC_FACTOR * Math.sqrt(variance);
    }

    private static double median(List<Double> values) {
        List<Double> sorted = values.stream().sorted().toList();
        int middle = sorted.size() / 2;
        return sorted.size() % 2 == 1 ? sorted.get(middle) : (sorted.get(middle - 1) + sorted.get(middle)) / 2.0;
    }

    /** Deviation from the norm, centred on the usual deviation ("vs your usual"). */
    private static Double deviation(Double index, Baseline baseline) {
        return index != null && baseline.trend() != null ? index - baseline.trend() - baseline.centre() : null;
    }

    private static Double zScore(Double index, Baseline baseline) {
        Double deviation = deviation(index, baseline);
        return deviation != null && baseline.spread() != null ? deviation / baseline.spread() : null;
    }

    private static FormClass classify(Double index, double weight, Double error, Baseline baseline) {
        Double z = zScore(index, baseline);
        if (z == null || weight < MIN_WEIGHT) {
            return FormClass.UNKNOWN;
        }
        double deviation = deviation(index, baseline);
        double threshold = Math.max(baseline.swc() != null ? baseline.swc() : 0.0, error != null ? error : 0.0);
        if (z >= CLASS_THRESHOLD && deviation > threshold) {
            return FormClass.GOOD;
        }
        if (z <= -CLASS_THRESHOLD && -deviation > threshold) {
            return FormClass.BAD;
        }
        return FormClass.NORMAL;
    }

    private static double confidence(double weight) {
        return weight / (weight + CONFIDENCE_K);
    }

    private static double cap(double confidence, boolean speedOnly) {
        return speedOnly ? Math.min(confidence, SPEED_ONLY_MAX_CONFIDENCE) : confidence;
    }

    private record DayPoint(LocalDate date, double index, double weight) {
    }

    /** Longest run of days without a ride between two scored days (both ends count as ridden). */
    static long longestGap(TreeSet<LocalDate> activeDays, LocalDate from, LocalDate to) {
        long longest = 0;
        LocalDate previous = from;
        for (LocalDate day : activeDays.subSet(from, false, to, false)) {
            longest = Math.max(longest, ChronoUnit.DAYS.between(previous, day));
            previous = day;
        }
        return Math.max(longest, ChronoUnit.DAYS.between(previous, to));
    }

    private record Baseline(Double trend, Double spread, double centre, Double swc, boolean afterBreak) {
    }

    private static final class RideAccumulator {
        private final UUID activityId;
        private final LocalDate date;
        private final Sums sums = new Sums();
        private boolean anyPower;

        private RideAccumulator(UUID activityId, LocalDate date) {
            this.activityId = activityId;
            this.date = date;
        }

        private void add(EffortResidual residual) {
            double common = EFFORT_WEIGHT * durationWeight(residual.durationSec())
                    * (residual.segmentPriorCount() == 0 ? NO_HISTORY_FACTOR : 1.0);
            Double speed = finite(residual.speedResidual());
            double trust = Math.max(0, residual.powerTrustWeight());
            Double power = trust > 0 ? finite(residual.powerResidual()) : null;
            if (speed != null && power != null) {
                sums.add((speed + trust * power) / (1 + trust), common);
                anyPower = true;
            } else if (power != null) {
                sums.add(power, common * trust);
                anyPower = true;
            } else if (speed != null) {
                sums.add(speed, common);
            }
        }

        private static Double finite(Double value) {
            return value != null && Double.isFinite(value) ? value : null;
        }

        private boolean speedOnly() {
            return !anyPower && sums.weight > 0;
        }

        private double weight() {
            return sums.weight;
        }

        private int effortCount() {
            return sums.count;
        }

        private Double index() {
            return sums.weight > 0 ? sums.weighted / (sums.weight + SHRINK_K) : null;
        }

        /** Standard error of the ride's weighted mean residual; null with fewer than two efforts. */
        private Double standardError() {
            if (sums.count < 2 || sums.weight <= 0) {
                return null;
            }
            double mean = sums.weighted / sums.weight;
            double variance = Math.max(0, sums.weightedSquares / sums.weight - mean * mean);
            double effectiveCount = sums.weight * sums.weight / sums.squaredWeights;
            return Math.sqrt(variance / effectiveCount);
        }
    }

    private static final class Sums {
        private double weight;
        private double weighted;
        private double weightedSquares;
        private double squaredWeights;
        private int count;

        private void add(double value, double effortWeight) {
            weight += effortWeight;
            weighted += effortWeight * value;
            weightedSquares += effortWeight * value * value;
            squaredWeights += effortWeight * effortWeight;
            count++;
        }
    }
}
