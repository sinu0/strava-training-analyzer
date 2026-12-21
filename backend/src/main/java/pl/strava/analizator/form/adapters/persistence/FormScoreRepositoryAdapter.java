package pl.strava.analizator.form.adapters.persistence;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.form.domain.ActivityFormScore;
import pl.strava.analizator.form.domain.DailyFormScore;
import pl.strava.analizator.form.domain.EffortForm;
import pl.strava.analizator.form.domain.FormClass;
import pl.strava.analizator.form.domain.FormModelRun;
import pl.strava.analizator.form.domain.port.FormScoreRepository;

@Repository
@RequiredArgsConstructor
public class FormScoreRepositoryAdapter implements FormScoreRepository {

    private static final TypeReference<Map<String, Object>> METRICS = new TypeReference<>() {
    };

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    @Override
    public FormModelRun saveRun(FormModelRun run) {
        FormModelRun saved = run.getId() == null ? run.toBuilder().id(UUID.randomUUID()).build() : run;
        jdbc.update("""
                INSERT INTO ml_model_runs (id, model_kind, model_version, status, started_at, completed_at,
                    training_fingerprint, row_count, metrics, error_message)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?)
                ON CONFLICT (id) DO UPDATE SET model_version = EXCLUDED.model_version, status = EXCLUDED.status,
                    completed_at = EXCLUDED.completed_at, training_fingerprint = EXCLUDED.training_fingerprint,
                    row_count = EXCLUDED.row_count, metrics = EXCLUDED.metrics, error_message = EXCLUDED.error_message
                """,
                saved.getId(), saved.getModelKind(), saved.getModelVersion(), saved.getStatus(),
                Timestamp.from(saved.getStartedAt()),
                saved.getCompletedAt() != null ? Timestamp.from(saved.getCompletedAt()) : null,
                saved.getTrainingFingerprint(), saved.getRowCount(), writeMetrics(saved.getMetrics()),
                saved.getErrorMessage());
        return saved;
    }

    @Override
    public Optional<FormModelRun> findLatestRun(String modelKind) {
        return jdbc.query("SELECT *, metrics::text AS metrics_json FROM ml_model_runs WHERE model_kind = ? "
                + "ORDER BY started_at DESC LIMIT 1", this::mapRun, modelKind).stream().findFirst();
    }

    @Override
    public Optional<FormModelRun> findLatestCompletedRun(String modelKind) {
        return jdbc.query("SELECT *, metrics::text AS metrics_json FROM ml_model_runs WHERE model_kind = ? "
                + "AND status = 'COMPLETED' ORDER BY started_at DESC LIMIT 1", this::mapRun, modelKind)
                .stream().findFirst();
    }

    @Override
    @Transactional
    public void replaceScores(UUID runId, List<EffortForm> efforts, List<ActivityFormScore> activities,
                              List<DailyFormScore> days) {
        jdbc.update("DELETE FROM segment_effort_form");
        jdbc.update("DELETE FROM activity_form_scores");
        jdbc.update("DELETE FROM daily_form_scores");
        jdbc.batchUpdate("""
                INSERT INTO segment_effort_form (effort_id, run_id, activity_id, segment_id, expected_speed_ms,
                    speed_residual, expected_power_w, power_residual) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, efforts, 500, (statement, effort) -> {
            statement.setObject(1, effort.effortId());
            statement.setObject(2, runId);
            statement.setObject(3, effort.activityId());
            statement.setLong(4, effort.segmentId());
            statement.setObject(5, effort.expectedSpeedMs());
            statement.setObject(6, effort.speedResidual());
            statement.setObject(7, effort.expectedPowerW());
            statement.setObject(8, effort.powerResidual());
        });
        jdbc.batchUpdate("""
                INSERT INTO activity_form_scores (activity_id, run_id, local_date, form_index, trend, deviation,
                    z_score, form_class, confidence, weight, effort_count, after_break)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, activities, 500, (statement, score) -> {
            statement.setObject(1, score.activityId());
            statement.setObject(2, runId);
            statement.setDate(3, Date.valueOf(score.date()));
            statement.setObject(4, score.formIndex());
            statement.setObject(5, score.trend());
            statement.setObject(6, score.deviation());
            statement.setObject(7, score.zScore());
            statement.setString(8, score.formClass().name());
            statement.setDouble(9, score.confidence());
            statement.setDouble(10, score.weight());
            statement.setInt(11, score.effortCount());
            statement.setBoolean(12, score.afterBreak());
        });
        jdbc.batchUpdate("""
                INSERT INTO daily_form_scores (local_date, run_id, form_index, trend, deviation, z_score, form_class,
                    confidence, activity_count, effort_count, after_break) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, days, 500, (statement, day) -> {
            statement.setDate(1, Date.valueOf(day.date()));
            statement.setObject(2, runId);
            statement.setObject(3, day.formIndex());
            statement.setObject(4, day.trend());
            statement.setObject(5, day.deviation());
            statement.setObject(6, day.zScore());
            statement.setString(7, day.formClass().name());
            statement.setDouble(8, day.confidence());
            statement.setInt(9, day.activityCount());
            statement.setInt(10, day.effortCount());
            statement.setBoolean(11, day.afterBreak());
        });
    }

    @Override
    public Optional<ActivityFormScore> findActivityScore(UUID activityId) {
        return jdbc.query("SELECT * FROM activity_form_scores WHERE activity_id = ?", this::mapActivity, activityId)
                .stream().findFirst();
    }

    @Override
    public List<EffortForm> findEffortForms(UUID activityId) {
        return jdbc.query("SELECT * FROM segment_effort_form WHERE activity_id = ?", (rs, row) -> new EffortForm(
                rs.getObject("effort_id", UUID.class), rs.getObject("activity_id", UUID.class), rs.getLong("segment_id"),
                nullableDouble(rs, "expected_speed_ms"), nullableDouble(rs, "speed_residual"),
                nullableDouble(rs, "expected_power_w"), nullableDouble(rs, "power_residual")), activityId);
    }

    @Override
    public List<ActivityFormScore> findActivityScores(LocalDate from, LocalDate to) {
        return jdbc.query("SELECT s.* FROM activity_form_scores s JOIN activities a ON a.id = s.activity_id "
                + "WHERE a.deleted_on_source_at IS NULL AND s.local_date >= ? AND s.local_date < ? ORDER BY s.local_date",
                this::mapActivity, Date.valueOf(from), Date.valueOf(to));
    }

    @Override
    public List<DailyFormScore> findDailyScores(LocalDate from, LocalDate to) {
        return jdbc.query("SELECT * FROM daily_form_scores WHERE local_date >= ? AND local_date < ? ORDER BY local_date",
                (rs, row) -> new DailyFormScore(rs.getDate("local_date").toLocalDate(), nullableDouble(rs, "form_index"),
                        nullableDouble(rs, "trend"), nullableDouble(rs, "deviation"), nullableDouble(rs, "z_score"),
                        FormClass.valueOf(rs.getString("form_class")), rs.getDouble("confidence"),
                        rs.getInt("activity_count"), rs.getInt("effort_count"), rs.getBoolean("after_break")),
                Date.valueOf(from), Date.valueOf(to));
    }

    private ActivityFormScore mapActivity(ResultSet rs, int row) throws SQLException {
        return new ActivityFormScore(rs.getObject("activity_id", UUID.class), rs.getDate("local_date").toLocalDate(),
                nullableDouble(rs, "form_index"), nullableDouble(rs, "trend"), nullableDouble(rs, "deviation"),
                nullableDouble(rs, "z_score"), FormClass.valueOf(rs.getString("form_class")), rs.getDouble("confidence"),
                rs.getDouble("weight"), rs.getInt("effort_count"), rs.getBoolean("after_break"));
    }

    private FormModelRun mapRun(ResultSet rs, int row) throws SQLException {
        Timestamp completedAt = rs.getTimestamp("completed_at");
        return FormModelRun.builder()
                .id(rs.getObject("id", UUID.class))
                .modelKind(rs.getString("model_kind"))
                .modelVersion(rs.getString("model_version"))
                .status(rs.getString("status"))
                .startedAt(rs.getTimestamp("started_at").toInstant())
                .completedAt(completedAt != null ? completedAt.toInstant() : null)
                .trainingFingerprint(rs.getString("training_fingerprint"))
                .rowCount(rs.getInt("row_count"))
                .metrics(readMetrics(rs.getString("metrics_json")))
                .errorMessage(rs.getString("error_message"))
                .build();
    }

    private static Double nullableDouble(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
    }

    private String writeMetrics(Map<String, Object> metrics) {
        if (metrics == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(metrics);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize model metrics", exception);
        }
    }

    private Map<String, Object> readMetrics(String json) {
        if (json == null) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, METRICS);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Corrupted model metrics JSON", exception);
        }
    }
}
