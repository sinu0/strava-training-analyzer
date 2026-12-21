package pl.strava.analizator.form.domain;

import pl.strava.analizator.domain.form.HourlyWeather;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.model.ActivityDataQualityPolicy;
import pl.strava.analizator.segments.domain.Segment;
import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.quality.domain.MovingMask;
import pl.strava.analizator.quality.domain.SensorTrust;

/**
 * Builds form-model rows ride by ride. Rides must be added in chronological order: segment priors
 * only use efforts from earlier rides, so no row sees its own ride or the future.
 */
public class FormSampleBuilder {

    public static final String VERSION = "form-samples-2";

    static final int PRIOR_WINDOW = 10;
    static final int MIN_DURATION_SEC = 30;
    static final double MIN_DISTANCE_M = 200;
    static final double MIN_SPEED_MS = 1.0;
    static final double MAX_SPEED_MS = 25.0;
    static final int MIN_MEASURED_POWER_W = 50;
    static final int MIN_HEARTRATE = 60;
    static final int MAX_STREAM_GAP_SEC = 10;
    /** Efforts that stood still longer than this share of the time (traffic lights, stops) say nothing about form. */
    static final double MIN_MOVING_SHARE = 0.9;
    /** Below this start-to-end distance (share of the segment length) the segment is a loop with no single heading. */
    private static final double MIN_STRAIGHTNESS = 0.3;

    private final ZoneId zone;
    private final Map<Long, Deque<Double>> speedHistory = new HashMap<>();
    private final Map<Long, Deque<Double>> powerHistory = new HashMap<>();

    public FormSampleBuilder(ZoneId zone) {
        this.zone = zone;
    }

    public List<FormEffortSample> add(FormRide ride) {
        List<FormEffortSample> samples = new ArrayList<>();
        Activity activity = ride.activity();
        MovingMask mask = activity.getVelocityStream() != null
                ? MovingMask.of(activity.getTimeStream(), activity.getVelocityStream(), null, null) : null;
        for (SegmentEffort effort : ride.efforts()) {
            Segment segment = ride.segments().get(effort.getSegmentId());
            FormEffortSample sample = hasStop(mask, effort) ? null : toSample(ride, effort, segment);
            if (sample != null) {
                samples.add(sample);
            }
        }
        samples.forEach(this::remember);
        return samples;
    }

    private FormEffortSample toSample(FormRide ride, SegmentEffort effort, Segment segment) {
        Integer elapsed = effort.getElapsedTimeSec();
        if (effort.getId() == null || effort.getSegmentId() == null || effort.getStartedAt() == null
                || elapsed == null || elapsed < MIN_DURATION_SEC || effort.getDistanceM() == null) {
            return null;
        }
        Integer moving = effort.getMovingTimeSec();
        if (moving != null && moving > 0 && moving < MIN_MOVING_SHARE * elapsed) {
            return null;
        }
        int duration = moving != null && moving > 0 ? moving : elapsed;
        double distance = effort.getDistanceM().doubleValue();
        double speed = distance / duration;
        if (distance < MIN_DISTANCE_M || speed < MIN_SPEED_MS || speed > MAX_SPEED_MS) {
            return null;
        }
        Activity activity = ride.activity();
        long segmentId = effort.getSegmentId();
        Deque<Double> speeds = speedHistory.getOrDefault(segmentId, new ArrayDeque<>());
        Deque<Double> powers = powerHistory.getOrDefault(segmentId, new ArrayDeque<>());
        OffsetDateTime startedAt = effort.getStartedAt();
        Wind wind = wind(ride.weather(), startedAt, segment);
        SensorTrust powerTrust = ride.powerTrust() != null ? ride.powerTrust() : SensorTrust.TRUSTED;
        boolean hrUsable = ride.hrTrust() != SensorTrust.UNTRUSTED;

        return new FormEffortSample(
                effort.getId(),
                activity.getId(),
                segmentId,
                startedAt,
                startedAt.atZoneSameInstant(zone).toLocalDate(),
                Math.log(speed),
                powerTrust == SensorTrust.UNTRUSTED ? null : measuredLogPower(effort, duration),
                median(speeds),
                median(powers),
                speeds.size(),
                powers.size(),
                distance,
                segment != null && segment.getAverageGrade() != null ? segment.getAverageGrade().doubleValue() : null,
                effort.getElevationGainM() != null ? effort.getElevationGainM().doubleValue() : null,
                duration,
                hrUsable && effort.getAverageHeartrate() != null && effort.getAverageHeartrate() >= MIN_HEARTRATE
                        ? effort.getAverageHeartrate().doubleValue() : null,
                effort.getAverageCadence() != null && effort.getAverageCadence() > 0
                        ? effort.getAverageCadence().doubleValue() : null,
                secondsIntoRide(activity, effort),
                // a broken meter's work would feed the speed model's fatigue feature too
                powerTrust == SensorTrust.UNTRUSTED ? null : kilojoulesBefore(activity, effort.getStartIndex()),
                wind.headwind(),
                wind.crosswind(),
                wind.temperature() != null ? wind.temperature()
                        : activity.getAvgTempC() != null ? activity.getAvgTempC().doubleValue() : null,
                startedAt.atZoneSameInstant(zone).getHour(),
                activity.getGearId() != null ? activity.getGearId().toString() : null,
                powerTrust.weight());
    }

    /** A stop inside the effort's stream slice (light, shop) makes its time meaningless for form. */
    private static boolean hasStop(MovingMask mask, SegmentEffort effort) {
        Integer start = effort.getStartIndex();
        Integer end = effort.getEndIndex();
        if (mask == null || start == null || end == null || end <= start || end >= mask.length()) {
            return false;
        }
        return !mask.isContinuous(start, end);
    }

    private void remember(FormEffortSample sample) {
        push(speedHistory, sample.segmentId(), sample.logSpeed());
        if (sample.logPower() != null) {
            push(powerHistory, sample.segmentId(), sample.logPower());
        }
    }

    private static void push(Map<Long, Deque<Double>> history, long segmentId, double value) {
        Deque<Double> values = history.computeIfAbsent(segmentId, id -> new ArrayDeque<>());
        values.addLast(value);
        while (values.size() > PRIOR_WINDOW) {
            values.removeFirst();
        }
    }

    private static Double measuredLogPower(SegmentEffort effort, int durationSec) {
        return Boolean.TRUE.equals(effort.getDeviceWatts()) && effort.getAveragePowerW() != null
                && effort.getAveragePowerW() >= MIN_MEASURED_POWER_W
                && ActivityDataQualityPolicy.isPlausiblePower(effort.getAveragePowerW(), durationSec)
                ? Math.log(effort.getAveragePowerW()) : null;
    }

    private static Double median(Deque<Double> values) {
        if (values.isEmpty()) {
            return null;
        }
        List<Double> sorted = values.stream().sorted().toList();
        int middle = sorted.size() / 2;
        return sorted.size() % 2 == 1 ? sorted.get(middle) : (sorted.get(middle - 1) + sorted.get(middle)) / 2.0;
    }

    private static Double secondsIntoRide(Activity activity, SegmentEffort effort) {
        int[] time = activity.getTimeStream();
        Integer index = effort.getStartIndex();
        if (time != null && index != null && index >= 0 && index < time.length) {
            return (double) time[index];
        }
        if (activity.getStartedAt() != null) {
            return (double) Math.max(0, Duration.between(activity.getStartedAt(), effort.getStartedAt()).toSeconds());
        }
        return null;
    }

    private static Double kilojoulesBefore(Activity activity, Integer startIndex) {
        int[] power = activity.getPowerStream();
        int[] time = activity.getTimeStream();
        if (power == null || time == null || startIndex == null || startIndex < 0
                || startIndex >= power.length || startIndex >= time.length) {
            return null;
        }
        double joules = 0;
        for (int i = 1; i <= startIndex; i++) {
            int gap = Math.min(Math.max(time[i] - time[i - 1], 0), MAX_STREAM_GAP_SEC);
            joules += Math.max(power[i], 0) * (double) gap;
        }
        return joules / 1000.0;
    }

    private static Wind wind(HourlyWeather weather, OffsetDateTime at, Segment segment) {
        if (weather == null) {
            return Wind.NONE;
        }
        return weather.at(at.toInstant()).map(hour -> {
            Double bearing = bearing(segment);
            if (bearing == null || hour.windSpeedMs() == null || hour.windFromDeg() == null) {
                return new Wind(null, null, hour.temperatureC());
            }
            double angle = Math.toRadians(hour.windFromDeg() - bearing);
            return new Wind(hour.windSpeedMs() * Math.cos(angle), Math.abs(hour.windSpeedMs() * Math.sin(angle)),
                    hour.temperatureC());
        }).orElse(Wind.NONE);
    }

    /** Heading from segment start to end in degrees, or {@code null} for loops and missing coordinates. */
    static Double bearing(Segment segment) {
        if (segment == null || segment.getStartLatitude() == null || segment.getStartLongitude() == null
                || segment.getEndLatitude() == null || segment.getEndLongitude() == null
                || segment.getDistanceM() == null) {
            return null;
        }
        double straight = Geo.distanceMeters(segment.getStartLatitude(), segment.getStartLongitude(),
                segment.getEndLatitude(), segment.getEndLongitude());
        if (straight < MIN_STRAIGHTNESS * segment.getDistanceM().doubleValue()) {
            return null;
        }
        double lat1 = Math.toRadians(segment.getStartLatitude());
        double lat2 = Math.toRadians(segment.getEndLatitude());
        double deltaLon = Math.toRadians(segment.getEndLongitude() - segment.getStartLongitude());
        double y = Math.sin(deltaLon) * Math.cos(lat2);
        double x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);
        return (Math.toDegrees(Math.atan2(y, x)) + 360) % 360;
    }

    private record Wind(Double headwind, Double crosswind, Double temperature) {
        private static final Wind NONE = new Wind(null, null, null);
    }
}
