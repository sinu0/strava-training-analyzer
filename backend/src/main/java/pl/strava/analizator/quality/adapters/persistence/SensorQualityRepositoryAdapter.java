package pl.strava.analizator.quality.adapters.persistence;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.quality.domain.port.SensorQualityRepository;
import pl.strava.analizator.quality.domain.ActivityCalibration;
import pl.strava.analizator.quality.domain.ActivityStreamQuality;
import pl.strava.analizator.quality.domain.CalibrationVerdict;
import pl.strava.analizator.quality.domain.PeriodStatus;
import pl.strava.analizator.quality.domain.PowerCalibration;
import pl.strava.analizator.quality.domain.SensorPeriod;
import pl.strava.analizator.quality.domain.SensorTrust;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.quality.domain.StreamQuality;
import pl.strava.analizator.quality.domain.StreamVerdict;

@Repository
@RequiredArgsConstructor
public class SensorQualityRepositoryAdapter implements SensorQualityRepository {

    private final JdbcTemplate jdbc;

    @Override
    public List<SensorPeriod> findPeriods() {
        return jdbc.query("SELECT * FROM sensor_reliability_periods ORDER BY sensor, valid_from", this::mapPeriod);
    }

    @Override
    public Optional<SensorPeriod> findPeriod(UUID id) {
        return jdbc.query("SELECT * FROM sensor_reliability_periods WHERE id = ?", this::mapPeriod, id).stream().findFirst();
    }

    @Override
    public SensorPeriod savePeriod(SensorPeriod period) {
        SensorPeriod saved = period.id() == null
                ? new SensorPeriod(UUID.randomUUID(), period.sensor(), period.from(), period.to(), period.trust(),
                        period.strict(), period.status(), period.source(), period.note())
                : period;
        jdbc.update("""
                INSERT INTO sensor_reliability_periods (id, sensor, valid_from, valid_to, trust, strict, status, source, note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET sensor = EXCLUDED.sensor, valid_from = EXCLUDED.valid_from,
                    valid_to = EXCLUDED.valid_to, trust = EXCLUDED.trust, strict = EXCLUDED.strict,
                    status = EXCLUDED.status, source = EXCLUDED.source, note = EXCLUDED.note
                """, saved.id(), saved.sensor().name(), Date.valueOf(saved.from()),
                saved.to() != null ? Date.valueOf(saved.to()) : null, saved.trust().name(), saved.strict(),
                saved.status().name(), saved.source(), saved.note());
        return saved;
    }

    @Override
    public void updatePeriodStatus(UUID id, PeriodStatus status) {
        jdbc.update("UPDATE sensor_reliability_periods SET status = ? WHERE id = ?", status.name(), id);
    }

    @Override
    public void deletePeriod(UUID id) {
        jdbc.update("DELETE FROM sensor_reliability_periods WHERE id = ?", id);
    }

    @Override
    @Transactional
    public void replaceProposals(SensorType sensor, List<SensorPeriod> proposals) {
        jdbc.update("DELETE FROM sensor_reliability_periods WHERE sensor = ? AND status = 'PROPOSED' AND source = 'DETECTED'",
                sensor.name());
        proposals.forEach(this::savePeriod);
    }

    @Override
    public Map<UUID, SensorTrust> findOverrides(SensorType sensor) {
        Map<UUID, SensorTrust> result = new HashMap<>();
        jdbc.query("SELECT activity_id, trust FROM activity_sensor_overrides WHERE sensor = ?",
                rs -> {
                    result.put(rs.getObject("activity_id", UUID.class), SensorTrust.valueOf(rs.getString("trust")));
                }, sensor.name());
        return result;
    }

    @Override
    public void saveOverride(UUID activityId, SensorType sensor, SensorTrust trust, String note) {
        jdbc.update("""
                INSERT INTO activity_sensor_overrides (activity_id, sensor, trust, note, updated_at) VALUES (?, ?, ?, ?, NOW())
                ON CONFLICT (activity_id, sensor) DO UPDATE SET trust = EXCLUDED.trust, note = EXCLUDED.note,
                    updated_at = EXCLUDED.updated_at
                """, activityId, sensor.name(), trust.name(), note);
    }

    @Override
    public void deleteOverride(UUID activityId, SensorType sensor) {
        jdbc.update("DELETE FROM activity_sensor_overrides WHERE activity_id = ? AND sensor = ?", activityId, sensor.name());
    }

    @Override
    public void saveStreamQuality(UUID activityId, StreamQuality quality, int movingSeconds, int breakCount,
                                  String detectorVersion, boolean strict) {
        jdbc.update("""
                INSERT INTO activity_stream_quality (activity_id, sensor, checked_samples, flagged_samples, verdict,
                    moving_seconds, break_count, detector_version, strict, assessed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
                ON CONFLICT (activity_id, sensor) DO UPDATE SET checked_samples = EXCLUDED.checked_samples,
                    flagged_samples = EXCLUDED.flagged_samples, verdict = EXCLUDED.verdict,
                    moving_seconds = EXCLUDED.moving_seconds, break_count = EXCLUDED.break_count,
                    detector_version = EXCLUDED.detector_version, strict = EXCLUDED.strict,
                    assessed_at = EXCLUDED.assessed_at
                """, activityId, quality.sensor().name(), quality.checkedSamples(), quality.flaggedSamples(),
                quality.verdict().name(), movingSeconds, breakCount, detectorVersion, strict);
    }

    @Override
    public Map<UUID, ActivityStreamQuality> findStreamQuality(SensorType sensor) {
        Map<UUID, ActivityStreamQuality> result = new HashMap<>();
        jdbc.query("SELECT * FROM activity_stream_quality WHERE sensor = ?", rs -> {
            UUID id = rs.getObject("activity_id", UUID.class);
            result.put(id, new ActivityStreamQuality(id, sensor, StreamVerdict.valueOf(rs.getString("verdict")),
                    rs.getInt("checked_samples"), rs.getInt("flagged_samples"), rs.getString("detector_version")));
        }, sensor.name());
        return result;
    }

    @Override
    public Map<UUID, Boolean> findAssessedStrictness(String detectorVersion) {
        // a ride changed since its check (streams fetched by a repair, a Strava edit) is checked again: 111 rides
        // whose streams came after the check kept a MISSING verdict, so their heart rate read as untrusted
        Map<UUID, Boolean> result = new HashMap<>();
        jdbc.query("""
                SELECT q.activity_id, q.strict FROM activity_stream_quality q JOIN activities a ON a.id = q.activity_id
                WHERE q.sensor = 'POWER' AND q.detector_version = ? AND q.strict IS NOT NULL
                  AND (a.updated_at IS NULL OR a.updated_at <= q.assessed_at)
                """, rs -> {
            result.put(rs.getObject("activity_id", UUID.class), rs.getBoolean("strict"));
        }, detectorVersion);
        return result;
    }

    @Override
    public void saveCalibration(UUID activityId, LocalDate date, PowerCalibration calibration, Double systemMassKg,
                                String version) {
        jdbc.update("""
                INSERT INTO activity_power_calibration (activity_id, local_date, ratio, windows, verdict, system_mass_kg,
                    check_version, assessed_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
                ON CONFLICT (activity_id) DO UPDATE SET local_date = EXCLUDED.local_date, ratio = EXCLUDED.ratio,
                    windows = EXCLUDED.windows, verdict = EXCLUDED.verdict, system_mass_kg = EXCLUDED.system_mass_kg,
                    check_version = EXCLUDED.check_version, assessed_at = EXCLUDED.assessed_at
                """, activityId, Date.valueOf(date), calibration.ratio(), calibration.windows(),
                calibration.verdict().name(), systemMassKg, version);
    }

    @Override
    public List<ActivityCalibration> findCalibrations() {
        return jdbc.query("SELECT c.* FROM activity_power_calibration c JOIN activities a ON a.id = c.activity_id "
                + "WHERE a.deleted_on_source_at IS NULL ORDER BY c.local_date", (rs, row) -> new ActivityCalibration(
                rs.getObject("activity_id", UUID.class), rs.getDate("local_date").toLocalDate(), nullableDouble(rs, "ratio"),
                rs.getInt("windows"), CalibrationVerdict.valueOf(rs.getString("verdict")), nullableDouble(rs, "system_mass_kg")));
    }

    private SensorPeriod mapPeriod(ResultSet rs, int row) throws SQLException {
        Date to = rs.getDate("valid_to");
        return new SensorPeriod(rs.getObject("id", UUID.class), SensorType.valueOf(rs.getString("sensor")),
                rs.getDate("valid_from").toLocalDate(), to != null ? to.toLocalDate() : null,
                SensorTrust.valueOf(rs.getString("trust")), rs.getBoolean("strict"),
                PeriodStatus.valueOf(rs.getString("status")), rs.getString("source"), rs.getString("note"));
    }

    private static Double nullableDouble(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
    }
}
