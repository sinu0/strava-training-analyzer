package pl.strava.analizator.quality.application;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import pl.strava.analizator.quality.domain.ActivityCalibration;
import pl.strava.analizator.quality.domain.ActivityStreamQuality;
import pl.strava.analizator.quality.domain.CalibrationVerdict;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorTrustResolver;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.quality.domain.StreamVerdict;

/** Point-in-time view of everything that decides how far a ride's sensor data can be trusted. */
public class SensorTrustSnapshot {

    private final SensorTrustResolver resolver;
    private final Map<UUID, SensorTrust> powerOverrides;
    private final Map<UUID, SensorTrust> hrOverrides;
    private final Map<UUID, ActivityStreamQuality> powerQuality;
    private final Map<UUID, ActivityStreamQuality> hrQuality;
    private final Map<UUID, ActivityCalibration> calibrations;

    public SensorTrustSnapshot(SensorTrustResolver resolver, Map<UUID, SensorTrust> powerOverrides,
                               Map<UUID, SensorTrust> hrOverrides, Map<UUID, ActivityStreamQuality> powerQuality,
                               Map<UUID, ActivityStreamQuality> hrQuality, Map<UUID, ActivityCalibration> calibrations) {
        this.resolver = resolver;
        this.powerOverrides = Map.copyOf(powerOverrides);
        this.hrOverrides = Map.copyOf(hrOverrides);
        this.powerQuality = Map.copyOf(powerQuality);
        this.hrQuality = Map.copyOf(hrQuality);
        this.calibrations = Map.copyOf(calibrations);
    }

    public SensorTrust trust(UUID activityId, LocalDate date, SensorType sensor) {
        ActivityStreamQuality quality = quality(activityId, sensor);
        StreamVerdict verdict = quality != null ? quality.verdict() : null;
        ActivityCalibration calibration = calibrations.get(activityId);
        CalibrationVerdict calibrationVerdict = calibration != null ? calibration.verdict() : CalibrationVerdict.UNKNOWN;
        return resolver.resolve(sensor, date, override(activityId, sensor), verdict, calibrationVerdict);
    }

    /** The rider's own verdict on this ride's sensor, or null. */
    SensorTrust override(UUID activityId, SensorType sensor) {
        return (sensor == SensorType.POWER ? powerOverrides : hrOverrides).get(activityId);
    }

    /** The stored stream check, or null when the ride has not been checked. */
    ActivityStreamQuality quality(UUID activityId, SensorType sensor) {
        return (sensor == SensorType.POWER ? powerQuality : hrQuality).get(activityId);
    }
}
