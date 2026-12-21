package pl.strava.analizator.segments.application;

import pl.strava.analizator.application.PolylineCodec;
import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.stereotype.Component;

import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.segments.domain.SegmentEffort;

@Component
public class SegmentEffortMetricsCalculator {

    public SegmentEffort enrich(Activity activity, SegmentEffort effort) {
        if (effort.getStartIndex() == null || effort.getEndIndex() == null) {
            return effort;
        }
        int start = Math.max(0, effort.getStartIndex());
        int end = Math.max(start, effort.getEndIndex());
        BigDecimal distance = difference(activity.getDistanceStream(), start, end);
        String routePolyline = null;
        if (activity.getLatStream() != null && activity.getLngStream() != null) {
            routePolyline = PolylineCodec.encodeLatLng(
                    activity.getLatStream(), activity.getLngStream(), start, end);
        }
        BigDecimal effortDistance = distance != null ? distance : effort.getDistanceM();
        // Strava's own averages are over time and skip dropouts; a per-sample stream average is only the fallback
        return effort.toBuilder()
                .distanceM(effortDistance)
                .averagePowerW(effort.getAveragePowerW() != null ? effort.getAveragePowerW()
                        : averageShort(activity.getPowerStream(), start, end, null))
                .averageHeartrate(effort.getAverageHeartrate() != null ? effort.getAverageHeartrate()
                        : averageShort(activity.getHeartrateStream(), start, end, null))
                .averageCadence(effort.getAverageCadence() != null ? effort.getAverageCadence()
                        : averageShort(activity.getCadenceStream(), start, end, null))
                .averageSpeedMs(effortDistance != null && effort.getElapsedTimeSec() != null && effort.getElapsedTimeSec() > 0
                        ? effortDistance.divide(BigDecimal.valueOf(effort.getElapsedTimeSec()), 3, RoundingMode.HALF_UP)
                        : averageDecimal(activity.getVelocityStream(), start, end, effort.getAverageSpeedMs()))
                .elevationGainM(elevationGain(activity.getAltitudeStream(), start, end, effort.getElevationGainM()))
                .build();
    }

    public String routePolyline(Activity activity, SegmentEffort effort) {
        if (effort.getStartIndex() == null || effort.getEndIndex() == null
                || activity.getLatStream() == null || activity.getLngStream() == null) {
            return null;
        }
        return PolylineCodec.encodeLatLng(activity.getLatStream(), activity.getLngStream(),
                effort.getStartIndex(), effort.getEndIndex());
    }

    private Short averageShort(int[] values, int start, int end, Short fallback) {
        if (values == null || start >= values.length) return fallback;
        int last = Math.min(end, values.length - 1);
        if (last < start) return fallback;
        long sum = 0;
        int count = 0;
        for (int i = start; i <= last; i++) {
            sum += values[i];
            count++;
        }
        return count == 0 ? fallback : (short) Math.round((double) sum / count);
    }

    private BigDecimal averageDecimal(double[] values, int start, int end, BigDecimal fallback) {
        if (values == null || start >= values.length) return fallback;
        int last = Math.min(end, values.length - 1);
        if (last < start) return fallback;
        double sum = 0;
        int count = 0;
        for (int i = start; i <= last; i++) {
            sum += values[i];
            count++;
        }
        return count == 0 ? fallback : BigDecimal.valueOf(sum / count).setScale(3, RoundingMode.HALF_UP);
    }

    private BigDecimal difference(double[] values, int start, int end) {
        if (values == null || start >= values.length || end >= values.length || end <= start) return null;
        double difference = values[end] - values[start];
        return difference >= 0 ? BigDecimal.valueOf(difference).setScale(2, RoundingMode.HALF_UP) : null;
    }

    private BigDecimal elevationGain(double[] values, int start, int end, BigDecimal fallback) {
        if (values == null || start >= values.length) return fallback;
        int last = Math.min(end, values.length - 1);
        double gain = 0;
        for (int i = start + 1; i <= last; i++) {
            gain += Math.max(0, values[i] - values[i - 1]);
        }
        return BigDecimal.valueOf(gain).setScale(2, RoundingMode.HALF_UP);
    }
}
