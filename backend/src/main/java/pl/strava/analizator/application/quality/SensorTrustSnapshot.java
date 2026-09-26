package pl.strava.analizator.application.quality;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import pl.strava.analizator.domain.quality.ActivityCalibration;
import pl.strava.analizator.domain.quality.ActivityStreamQuality;
import pl.strava.analizator.domain.quality.CalibrationVerdict;
import pl.strava.analizator.domain.quality.SensorTrust;
import pl.strava.analizator.domain.quality.SensorTrustResolver;
import pl.strava.analizator.domain.quality.SensorType;
import pl.strava.analizator.domain.quality.StreamVerdict;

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
        Map<UUID, SensorTrust> overrides = sensor == SensorType.POWER ? powerOverrides : hrOverrides;
        ActivityStreamQuality quality = (sensor == SensorType.POWER ? powerQuality : hrQuality).get(activityId);
        StreamVerdict verdict = quality != null ? quality.verdict() : null;
        ActivityCalibration calibration = calibrations.get(activityId);
        CalibrationVerdict calibrationVerdict = calibration != null ? calibration.verdict() : CalibrationVerdict.UNKNOWN;
        return resolver.resolve(sensor, date, overrides.get(activityId), verdict, calibrationVerdict);
    }
}
