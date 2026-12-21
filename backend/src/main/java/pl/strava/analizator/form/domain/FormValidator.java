package pl.strava.analizator.form.domain;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableSet;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;

import pl.strava.analizator.domain.metrics.calculator.CtlAtlTsbCalculator;
import pl.strava.analizator.form.domain.FormValidationReport.FormCorrelation;
import pl.strava.analizator.form.domain.FormValidationReport.FormPersistence;
import pl.strava.analizator.form.domain.FormValidationReport.FormSplitHalf;
import pl.strava.analizator.form.domain.FormValidationReport.FormRestDays;

/**
 * Computes {@link FormValidationReport}: split-half reliability, day-to-day persistence, relation
 * with rest days and with training load (ATL/TSB from daily TSS, which the model never sees), agreement
 * of speed and power residuals, and the class balance.
 */
public class FormValidator {

    static final int MIN_EFFORTS_FOR_SPLIT = 6;
    private static final int[][] GAPS = {{0, 3}, {4, 10}, {11, 60}};
    private static final int[][] REST = {{1, 1}, {2, 2}, {3, 5}, {6, 9999}};

    public FormValidationReport validate(List<EffortResidual> residuals, FormScores scores,
                                         Map<LocalDate, Double> dailyTss, NavigableSet<LocalDate> activityDates) {
        return new FormValidationReport(splitHalf(residuals), persistence(scores.activities()),
                restDays(scores.days(), activityDates), loadCorrelation(scores.days(), dailyTss, true),
                loadCorrelation(scores.days(), dailyTss, false), speedPower(residuals), classes(scores.days()));
    }

    private static FormSplitHalf splitHalf(List<EffortResidual> residuals) {
        Map<UUID, List<Double>> byRide = new LinkedHashMap<>();
        residuals.forEach(residual -> {
            Double value = residual.powerResidual() != null ? residual.powerResidual() : residual.speedResidual();
            if (value != null) {
                byRide.computeIfAbsent(residual.activityId(), id -> new ArrayList<>()).add(value);
            }
        });
        List<Double> odd = new ArrayList<>();
        List<Double> even = new ArrayList<>();
        byRide.values().stream().filter(values -> values.size() >= MIN_EFFORTS_FOR_SPLIT).forEach(values -> {
            double a = 0;
            double b = 0;
            for (int i = 0; i < values.size(); i++) {
                if (i % 2 == 0) {
                    a += values.get(i);
                } else {
                    b += values.get(i);
                }
            }
            even.add(a / ((values.size() + 1) / 2));
            odd.add(b / (values.size() / 2));
        });
        Double r = pearson(odd, even);
        return new FormSplitHalf(odd.size(), round(r), r != null ? round(2 * r / (1 + r)) : null);
    }

    private static List<FormPersistence> persistence(List<ActivityFormScore> activities) {
        List<ActivityFormScore> scored = activities.stream().filter(score -> score.deviation() != null)
                .sorted(Comparator.comparing(ActivityFormScore::date)).toList();
        List<FormPersistence> result = new ArrayList<>();
        for (int[] gap : GAPS) {
            List<Double> current = new ArrayList<>();
            List<Double> next = new ArrayList<>();
            for (int i = 0; i + 1 < scored.size(); i++) {
                long days = ChronoUnit.DAYS.between(scored.get(i).date(), scored.get(i + 1).date());
                if (days >= gap[0] && days <= gap[1]) {
                    current.add(scored.get(i).deviation());
                    next.add(scored.get(i + 1).deviation());
                }
            }
            result.add(new FormPersistence(gap[0], gap[1], round(pearson(current, next)), current.size()));
        }
        return result;
    }

    private static List<FormRestDays> restDays(List<DailyFormScore> days, NavigableSet<LocalDate> activityDates) {
        List<FormRestDays> result = new ArrayList<>();
        for (int[] rest : REST) {
            List<Double> deviations = new ArrayList<>();
            for (DailyFormScore day : days) {
                LocalDate previous = activityDates.lower(day.date());
                if (day.deviation() == null || previous == null) {
                    continue;
                }
                long gap = ChronoUnit.DAYS.between(previous, day.date());
                if (gap >= rest[0] && gap <= rest[1]) {
                    deviations.add(day.deviation());
                }
            }
            Double mean = deviations.isEmpty() ? null
                    : round(100 * deviations.stream().mapToDouble(Double::doubleValue).average().orElse(0));
            result.add(new FormRestDays(rest[0], rest[1], mean, deviations.size()));
        }
        return result;
    }

    /** FormCorrelation of the day deviation with TSB (or ATL) entering the day, from EWMA of daily TSS (42/7 days). */
    private static FormCorrelation loadCorrelation(List<DailyFormScore> days, Map<LocalDate, Double> dailyTss, boolean tsb) {
        if (dailyTss == null || dailyTss.isEmpty()) {
            return new FormCorrelation(null, 0);
        }
        TreeMap<LocalDate, Double> tss = new TreeMap<>(dailyTss);
        Map<LocalDate, double[]> state = new TreeMap<>();
        double ctl = 0;
        double atl = 0;
        for (LocalDate date = tss.firstKey(); !date.isAfter(tss.lastKey().plusDays(1)); date = date.plusDays(1)) {
            state.put(date, new double[] {ctl, atl});
            double load = tss.getOrDefault(date, 0.0);
            ctl = CtlAtlTsbCalculator.nextCtl(ctl, load);
            atl = CtlAtlTsbCalculator.nextAtl(atl, load);
        }
        List<Double> x = new ArrayList<>();
        List<Double> y = new ArrayList<>();
        for (DailyFormScore day : days) {
            double[] entering = state.get(day.date());
            if (day.deviation() != null && entering != null) {
                x.add(tsb ? entering[0] - entering[1] : entering[1]);
                y.add(day.deviation());
            }
        }
        return new FormCorrelation(round(pearson(x, y)), x.size());
    }

    private static FormCorrelation speedPower(List<EffortResidual> residuals) {
        Map<UUID, double[]> sums = new LinkedHashMap<>();
        residuals.stream().filter(r -> r.speedResidual() != null && r.powerResidual() != null).forEach(r -> {
            double[] value = sums.computeIfAbsent(r.activityId(), id -> new double[3]);
            value[0] += r.speedResidual();
            value[1] += r.powerResidual();
            value[2]++;
        });
        List<Double> speed = new ArrayList<>();
        List<Double> power = new ArrayList<>();
        sums.values().stream().filter(value -> value[2] >= 3).forEach(value -> {
            speed.add(value[0] / value[2]);
            power.add(value[1] / value[2]);
        });
        return new FormCorrelation(round(pearson(speed, power)), speed.size());
    }

    private static Map<String, Long> classes(List<DailyFormScore> days) {
        Map<String, Long> counts = new TreeMap<>(days.stream()
                .collect(Collectors.groupingBy(day -> day.formClass().name(), Collectors.counting())));
        for (FormClass formClass : FormClass.values()) {
            counts.putIfAbsent(formClass.name(), 0L);
        }
        return counts;
    }

    static Double pearson(List<Double> x, List<Double> y) {
        int n = Math.min(x.size(), y.size());
        if (n < 3) {
            return null;
        }
        double mx = x.stream().limit(n).mapToDouble(Double::doubleValue).average().orElse(0);
        double my = y.stream().limit(n).mapToDouble(Double::doubleValue).average().orElse(0);
        double sxy = 0;
        double sxx = 0;
        double syy = 0;
        for (int i = 0; i < n; i++) {
            sxy += (x.get(i) - mx) * (y.get(i) - my);
            sxx += Math.pow(x.get(i) - mx, 2);
            syy += Math.pow(y.get(i) - my, 2);
        }
        return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
    }

    private static Double round(Double value) {
        return value == null || !Double.isFinite(value) ? null : Math.round(value * 1000) / 1000.0;
    }

    public static NavigableSet<LocalDate> dates(List<LocalDate> dates) {
        return new TreeSet<>(dates);
    }
}
