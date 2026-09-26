package pl.strava.analizator.domain.form;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

/**
 * Turns per-effort model residuals into ride and day form scores.
 *
 * <p>Ride index = shrunk weighted mean of effort residuals (measured power beats speed, efforts on
 * segments without history count half). Day index = weighted mean of its rides. The trend and the
 * spread used for classification only look at earlier days, so a score never depends on the future.
 */
public class FormAggregator {

    static final double POWER_WEIGHT = 2.0;
    static final double SPEED_WEIGHT = 1.0;
    static final double NO_HISTORY_FACTOR = 0.5;
    static final double SHRINK_K = 2.0;
    static final double MIN_WEIGHT = 1.5;
    static final int TREND_WINDOW_DAYS = 90;
    static final int MIN_TREND_DAYS = 3;
    static final int MIN_SPREAD_DAYS = 8;
    static final double MIN_SPREAD = 0.01;
    static final double CLASS_THRESHOLD = 1.0;
    private static final double CONFIDENCE_K = 4.0;
    private static final double MAD_TO_SD = 1.4826;

    public FormScores aggregate(List<EffortResidual> residuals) {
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

        for (Map.Entry<LocalDate, List<RideAccumulator>> entry : ridesByDay.entrySet()) {
            LocalDate date = entry.getKey();
            Baseline baseline = new Baseline(trend(history, date), spread(priorDeviations));
            baselines.put(date, baseline);

            double weight = 0;
            double weighted = 0;
            int efforts = 0;
            for (RideAccumulator ride : entry.getValue()) {
                efforts += ride.effortCount;
                Double index = ride.index();
                if (index != null) {
                    weight += ride.weight;
                    weighted += ride.weight * index;
                }
            }
            Double dayIndex = weight > 0 ? weighted / weight : null;
            days.add(new DailyFormScore(date, dayIndex, baseline.trend(), deviation(dayIndex, baseline),
                    zScore(dayIndex, baseline), classify(dayIndex, weight, baseline), confidence(weight),
                    entry.getValue().size(), efforts));

            if (dayIndex != null) {
                Double dayDeviation = deviation(dayIndex, baseline);
                if (dayDeviation != null) {
                    priorDeviations.add(dayDeviation);
                }
                history.add(new DayPoint(date, dayIndex, weight));
            }
        }

        List<ActivityFormScore> activities = rides.values().stream()
                .sorted(Comparator.comparing((RideAccumulator ride) -> ride.date))
                .map(ride -> {
                    Baseline baseline = baselines.get(ride.date);
                    Double index = ride.index();
                    return new ActivityFormScore(ride.activityId, ride.date, index, baseline.trend(),
                            deviation(index, baseline), zScore(index, baseline),
                            classify(index, ride.weight, baseline), confidence(ride.weight), ride.weight,
                            ride.effortCount);
                })
                .toList();

        return new FormScores(activities, days);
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

    private static double median(List<Double> values) {
        List<Double> sorted = values.stream().sorted().toList();
        int middle = sorted.size() / 2;
        return sorted.size() % 2 == 1 ? sorted.get(middle) : (sorted.get(middle - 1) + sorted.get(middle)) / 2.0;
    }

    private static Double deviation(Double index, Baseline baseline) {
        return index != null && baseline.trend() != null ? index - baseline.trend() : null;
    }

    private static Double zScore(Double index, Baseline baseline) {
        Double deviation = deviation(index, baseline);
        return deviation != null && baseline.spread() != null ? deviation / baseline.spread() : null;
    }

    private static FormClass classify(Double index, double weight, Baseline baseline) {
        Double z = zScore(index, baseline);
        if (z == null || weight < MIN_WEIGHT) {
            return FormClass.UNKNOWN;
        }
        if (z >= CLASS_THRESHOLD) {
            return FormClass.GOOD;
        }
        return z <= -CLASS_THRESHOLD ? FormClass.BAD : FormClass.NORMAL;
    }

    private static double confidence(double weight) {
        return weight / (weight + CONFIDENCE_K);
    }

    private record DayPoint(LocalDate date, double index, double weight) {
    }

    private record Baseline(Double trend, Double spread) {
    }

    private static final class RideAccumulator {
        private final UUID activityId;
        private final LocalDate date;
        private double weight;
        private double weighted;
        private int effortCount;

        private RideAccumulator(UUID activityId, LocalDate date) {
            this.activityId = activityId;
            this.date = date;
        }

        private void add(EffortResidual residual) {
            Double value = residual.powerResidual() != null ? residual.powerResidual() : residual.speedResidual();
            if (value == null || !Double.isFinite(value)) {
                return;
            }
            double effortWeight = residual.powerResidual() != null ? POWER_WEIGHT : SPEED_WEIGHT;
            if (residual.segmentPriorCount() == 0) {
                effortWeight *= NO_HISTORY_FACTOR;
            }
            weight += effortWeight;
            weighted += effortWeight * value;
            effortCount++;
        }

        private Double index() {
            return weight > 0 ? weighted / (weight + SHRINK_K) : null;
        }
    }
}
