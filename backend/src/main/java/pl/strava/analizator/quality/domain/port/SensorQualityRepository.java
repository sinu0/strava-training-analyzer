package pl.strava.analizator.quality.domain.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import pl.strava.analizator.quality.domain.ActivityCalibration;
import pl.strava.analizator.quality.domain.ActivityStreamQuality;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.PowerCalibration;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.quality.domain.StreamQuality;

public interface SensorQualityRepository {

    List<SensorPeriod> findPeriods();

    Optional<SensorPeriod> findPeriod(UUID id);

    SensorPeriod savePeriod(SensorPeriod period);

    void updatePeriodStatus(UUID id, PeriodStatus status);

    void deletePeriod(UUID id);

    /** Replaces the detector's pending proposals for a sensor; confirmed and rejected periods stay. */
    void replaceProposals(SensorType sensor, List<SensorPeriod> proposals);

    Map<UUID, SensorTrust> findOverrides(SensorType sensor);

    void saveOverride(UUID activityId, SensorType sensor, SensorTrust trust, String note);

    void deleteOverride(UUID activityId, SensorType sensor);

    /** {@code strict}: the verdict came from the strict detector. */
    void saveStreamQuality(UUID activityId, StreamQuality quality, int movingSeconds, int breakCount, String detectorVersion,
                           boolean strict);

    Map<UUID, ActivityStreamQuality> findStreamQuality(SensorType sensor);

    /** Rides whose power was assessed with this detector version, and whether the strict detector did it. */
    Map<UUID, Boolean> findAssessedStrictness(String detectorVersion);

    void saveCalibration(UUID activityId, LocalDate date, PowerCalibration calibration, Double systemMassKg, String version);

    List<ActivityCalibration> findCalibrations();
}
