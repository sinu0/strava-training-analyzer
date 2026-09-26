package pl.strava.analizator.domain.port;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import pl.strava.analizator.domain.quality.ActivityCalibration;
import pl.strava.analizator.domain.quality.ActivityStreamQuality;
import pl.strava.analizator.domain.quality.PeriodStatus;
import pl.strava.analizator.domain.quality.PowerCalibration;
import pl.strava.analizator.domain.quality.SensorPeriod;
import pl.strava.analizator.domain.quality.SensorTrust;
import pl.strava.analizator.domain.quality.SensorType;
import pl.strava.analizator.domain.quality.StreamQuality;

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

    void saveStreamQuality(UUID activityId, StreamQuality quality, int movingSeconds, int breakCount, String detectorVersion);

    Map<UUID, ActivityStreamQuality> findStreamQuality(SensorType sensor);

    /** Activities whose stream quality was assessed with this detector version. */
    Set<UUID> findAssessedActivityIds(String detectorVersion);

    void saveCalibration(UUID activityId, LocalDate date, PowerCalibration calibration, Double systemMassKg, String version);

    List<ActivityCalibration> findCalibrations();
}
