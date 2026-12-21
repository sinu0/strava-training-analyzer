package pl.strava.analizator.feedback.adapters.persistence;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.feedback.domain.ActivityFeedback;
import pl.strava.analizator.feedback.domain.PendingFeedback;
import pl.strava.analizator.feedback.domain.port.ActivityFeedbackRepository;

@Repository
@RequiredArgsConstructor
public class ActivityFeedbackRepositoryAdapter implements ActivityFeedbackRepository {

    private final JdbcTemplate jdbc;

    @Override
    public Optional<ActivityFeedback> find(UUID activityId) {
        return jdbc.query("SELECT * FROM activity_feedback WHERE activity_id = ?", this::map, activityId).stream().findFirst();
    }

    @Override
    public List<ActivityFeedback> findAll() {
        return jdbc.query("SELECT * FROM activity_feedback", this::map);
    }

    @Override
    public ActivityFeedback save(ActivityFeedback feedback) {
        jdbc.update("""
                INSERT INTO activity_feedback (activity_id, rpe, legs, note, source, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, NOW(), NOW())
                ON CONFLICT (activity_id) DO UPDATE SET rpe = EXCLUDED.rpe, legs = EXCLUDED.legs, note = EXCLUDED.note,
                    source = EXCLUDED.source, updated_at = NOW()
                """, feedback.activityId(), feedback.rpe(), feedback.legs(), feedback.note(),
                feedback.source() != null ? feedback.source() : "USER");
        return find(feedback.activityId()).orElseThrow();
    }

    @Override
    public List<PendingFeedback> findPending(OffsetDateTime from, int limit) {
        return jdbc.query("""
                SELECT a.id, a.name, a.sport_type, a.started_at, a.moving_time_sec, a.distance_m, we.rpe AS workout_rpe
                FROM activities a
                LEFT JOIN activity_feedback f ON f.activity_id = a.id
                LEFT JOIN workout_executions we ON we.activity_id = a.id
                WHERE a.deleted_on_source_at IS NULL AND f.activity_id IS NULL AND a.started_at >= ?
                ORDER BY a.started_at
                LIMIT ?
                """, (rs, row) -> new PendingFeedback(rs.getObject("id", UUID.class), rs.getString("name"),
                rs.getString("sport_type"), rs.getObject("started_at", OffsetDateTime.class),
                (Integer) rs.getObject("moving_time_sec"), rs.getObject("distance_m", BigDecimal.class),
                (Integer) rs.getObject("workout_rpe")), from, limit);
    }

    @Override
    public Optional<LocalDate> findRequiredFrom() {
        return jdbc.query("SELECT required_from FROM feedback_settings WHERE id = 1",
                (rs, row) -> rs.getDate("required_from").toLocalDate()).stream().findFirst();
    }

    @Override
    public void saveRequiredFrom(LocalDate date) {
        jdbc.update("""
                INSERT INTO feedback_settings (id, required_from) VALUES (1, ?)
                ON CONFLICT (id) DO UPDATE SET required_from = EXCLUDED.required_from
                """, Date.valueOf(date));
    }

    @Override
    public Map<UUID, Double> findSessionLoads(OffsetDateTime from, OffsetDateTime to) {
        Map<UUID, Double> loads = new HashMap<>();
        jdbc.query("""
                SELECT a.id, f.rpe * a.moving_time_sec / 60.0 AS load
                FROM activity_feedback f JOIN activities a ON a.id = f.activity_id
                WHERE a.deleted_on_source_at IS NULL AND a.started_at >= ? AND a.started_at < ? AND a.moving_time_sec IS NOT NULL
                """, rs -> {
            loads.put(rs.getObject("id", UUID.class), rs.getDouble("load"));
        }, from.withOffsetSameInstant(ZoneOffset.UTC), to.withOffsetSameInstant(ZoneOffset.UTC));
        return loads;
    }

    private ActivityFeedback map(ResultSet rs, int row) throws SQLException {
        Timestamp created = rs.getTimestamp("created_at");
        Timestamp updated = rs.getTimestamp("updated_at");
        return new ActivityFeedback(rs.getObject("activity_id", UUID.class), rs.getInt("rpe"),
                (Integer) (rs.getObject("legs") != null ? ((Number) rs.getObject("legs")).intValue() : null),
                rs.getString("note"), rs.getString("source"),
                created != null ? created.toInstant() : Instant.now(), updated != null ? updated.toInstant() : Instant.now());
    }
}
