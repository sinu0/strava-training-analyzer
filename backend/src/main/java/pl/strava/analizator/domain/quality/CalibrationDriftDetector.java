package pl.strava.analizator.domain.quality;

import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Finds periods in which the per-ride calibration ratio stays outside the band: a centred rolling
 * median over {@link #WINDOW} rides must be out of band for at least {@link #MIN_RIDES} rides spanning
 * {@link #MIN_SPAN_DAYS} days. Single outliers and short clusters (a trip on rough roads) never form a
 * period. Ratios are expected to be normalised to the trusted period. Proposals are confirmed by the user.
 */
public class CalibrationDriftDetector {

    static final int WINDOW = 5;
    static final int MIN_RIDES = 4;
    static final int MIN_SPAN_DAYS = 7;

    public List<SuspectPeriod> proposePeriods(List<RideCalibration> rides) {
        List<RideCalibration> sorted = rides.stream().sorted(Comparator.comparing(RideCalibration::date)).toList();
        List<SuspectPeriod> periods = new ArrayList<>();
        int runStart = -1;
        for (int i = 0; i <= sorted.size(); i++) {
            boolean out = i < sorted.size() && Math.abs(rollingMedian(sorted, i) - 1) > PowerCalibrationCheck.BAND;
            if (out) {
                if (runStart < 0) {
                    runStart = i;
                }
                continue;
            }
            if (runStart >= 0 && i - runStart >= MIN_RIDES) {
                List<Double> ratios = new ArrayList<>();
                int outRides = 0;
                int first = -1;
                int last = -1;
                for (int k = runStart; k < i; k++) {
                    if (Math.abs(sorted.get(k).ratio() - 1) > PowerCalibrationCheck.BAND) {
                        ratios.add(sorted.get(k).ratio());
                        outRides++;
                        first = first < 0 ? k : first;
                        last = k;
                    }
                }
                if (outRides >= MIN_RIDES && ChronoUnit.DAYS.between(
                        sorted.get(first).date(), sorted.get(last).date()) >= MIN_SPAN_DAYS) {
                    periods.add(new SuspectPeriod(sorted.get(first).date(), sorted.get(last).date(), median(ratios),
                            outRides));
                }
            }
            runStart = -1;
        }
        return periods;
    }

    private static double rollingMedian(List<RideCalibration> rides, int index) {
        int from = Math.max(0, index - WINDOW / 2);
        int to = Math.min(rides.size() - 1, index + WINDOW / 2);
        List<Double> values = new ArrayList<>();
        for (int i = from; i <= to; i++) {
            values.add(rides.get(i).ratio());
        }
        return median(values);
    }

    private static double median(List<Double> values) {
        List<Double> sorted = values.stream().sorted().toList();
        int middle = sorted.size() / 2;
        return sorted.size() % 2 == 1 ? sorted.get(middle) : (sorted.get(middle - 1) + sorted.get(middle)) / 2.0;
    }
}
