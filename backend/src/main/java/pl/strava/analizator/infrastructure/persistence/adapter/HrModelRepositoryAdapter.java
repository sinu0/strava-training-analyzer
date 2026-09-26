package pl.strava.analizator.infrastructure.persistence.adapter;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.hrmodel.DurabilityBin;
import pl.strava.analizator.domain.hrmodel.HrModelDay;
import pl.strava.analizator.domain.hrmodel.RideCardiacCost;
import pl.strava.analizator.domain.port.HrModelRepository;

@Repository
@RequiredArgsConstructor
public class HrModelRepositoryAdapter implements HrModelRepository {

    private static final TypeReference<List<DurabilityBin>> BINS = new TypeReference<>() {
    };

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void replaceAll(String modelVersion, Double hrMax, List<HrModelDay> days, List<RideCardiacCost> rides) {
        jdbc.update("DELETE FROM daily_hr_model");
        jdbc.update("DELETE FROM activity_cardiac_cost");
        jdbc.batchUpdate("""
                INSERT INTO daily_hr_model (local_date, tau, r2, rides, trust_weight, hr_at_150, hr_at_200, hr_at_250,
                    p_lt1, p_lt2, p_at_80_hrmax, p_at_90_hrmax) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, days, 500, (statement, day) -> {
            statement.setDate(1, Date.valueOf(day.date()));
            statement.setDouble(2, day.tau());
            statement.setDouble(3, day.r2());
            statement.setInt(4, day.rides());
            statement.setDouble(5, day.trustWeight());
            statement.setObject(6, day.hrAt150());
            statement.setObject(7, day.hrAt200());
            statement.setObject(8, day.hrAt250());
            statement.setObject(9, day.pLt1());
            statement.setObject(10, day.pLt2());
            statement.setObject(11, day.pAt80HrMax());
            statement.setObject(12, day.pAt90HrMax());
        });
        jdbc.batchUpdate("INSERT INTO activity_cardiac_cost (activity_id, residual_bpm, durability) VALUES (?, ?, CAST(? AS jsonb))",
                rides, 500, (statement, ride) -> {
                    statement.setObject(1, ride.activityId());
                    statement.setObject(2, ride.residualBpm());
                    statement.setString(3, write(ride.durability()));
                });
        jdbc.update("""
                INSERT INTO hr_model_meta (id, model_version, hr_max, computed_at) VALUES (1, ?, ?, NOW())
                ON CONFLICT (id) DO UPDATE SET model_version = EXCLUDED.model_version, hr_max = EXCLUDED.hr_max,
                    computed_at = EXCLUDED.computed_at
                """, modelVersion, hrMax);
    }

    @Override
    public List<HrModelDay> findDays(LocalDate from, LocalDate to) {
        return jdbc.query("SELECT * FROM daily_hr_model WHERE local_date >= ? AND local_date < ? ORDER BY local_date",
                this::mapDay, Date.valueOf(from), Date.valueOf(to));
    }

    @Override
    public Optional<RideCardiacCost> findRide(UUID activityId) {
        return jdbc.query("SELECT activity_id, residual_bpm, durability::text AS durability FROM activity_cardiac_cost "
                + "WHERE activity_id = ?", (rs, row) -> new RideCardiacCost(rs.getObject("activity_id", UUID.class),
                nullable(rs, "residual_bpm"), read(rs.getString("durability"))), activityId).stream().findFirst();
    }

    @Override
    public Map<UUID, Double> findRideCosts() {
        Map<UUID, Double> costs = new HashMap<>();
        jdbc.query("SELECT activity_id, residual_bpm FROM activity_cardiac_cost WHERE residual_bpm IS NOT NULL", rs -> {
            costs.put(rs.getObject("activity_id", UUID.class), rs.getDouble("residual_bpm"));
        });
        return costs;
    }

    @Override
    public Optional<String> findModelVersion() {
        return jdbc.queryForList("SELECT model_version FROM hr_model_meta WHERE id = 1", String.class).stream().findFirst();
    }

    @Override
    public Optional<Double> findHrMax() {
        return jdbc.query("SELECT hr_max FROM hr_model_meta WHERE id = 1", (rs, row) -> nullable(rs, "hr_max"))
                .stream().filter(Objects::nonNull).findFirst();
    }

    private HrModelDay mapDay(ResultSet rs, int row) throws SQLException {
        return new HrModelDay(rs.getDate("local_date").toLocalDate(), rs.getDouble("tau"), rs.getDouble("r2"),
                rs.getInt("rides"), rs.getDouble("trust_weight"), nullable(rs, "hr_at_150"), nullable(rs, "hr_at_200"),
                nullable(rs, "hr_at_250"), nullable(rs, "p_lt1"), nullable(rs, "p_lt2"), nullable(rs, "p_at_80_hrmax"),
                nullable(rs, "p_at_90_hrmax"));
    }

    private static Double nullable(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
    }

    private String write(List<DurabilityBin> bins) {
        try {
            return objectMapper.writeValueAsString(bins != null ? bins : List.of());
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize durability bins", exception);
        }
    }

    private List<DurabilityBin> read(String json) {
        try {
            return json == null ? List.of() : objectMapper.readValue(json, BINS);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Corrupted durability JSON", exception);
        }
    }
}
