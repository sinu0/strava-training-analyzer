package pl.strava.analizator.infrastructure.persistence.adapter;

import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.port.TrainingStateRepository;
import pl.strava.analizator.domain.state.DailyTrainingState;
import pl.strava.analizator.domain.state.TrainingState;

@Repository
@RequiredArgsConstructor
public class TrainingStateRepositoryAdapter implements TrainingStateRepository {

    private static final TypeReference<List<String>> STRINGS = new TypeReference<>() {
    };

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void replaceAll(List<DailyTrainingState> states, String version) {
        jdbc.update("DELETE FROM training_state");
        jdbc.batchUpdate("""
                INSERT INTO training_state (local_date, state, raw_state, cardiac_cost_ewma, rpe_residual_ewma, form_ewma,
                    wellness_ewma, reasons, assessor_version) VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?)
                """, states, 500, (statement, state) -> {
            statement.setDate(1, Date.valueOf(state.date()));
            statement.setString(2, state.state().name());
            statement.setString(3, state.rawState().name());
            statement.setObject(4, state.cardiacCostEwma());
            statement.setObject(5, state.rpeResidualEwma());
            statement.setObject(6, state.formEwma());
            statement.setObject(7, state.wellnessEwma());
            statement.setString(8, write(state.reasons()));
            statement.setString(9, version);
        });
    }

    @Override
    public List<DailyTrainingState> findRange(LocalDate from, LocalDate to) {
        return jdbc.query("SELECT *, reasons::text AS reasons_json FROM training_state WHERE local_date >= ? AND local_date < ? "
                + "ORDER BY local_date", this::map, Date.valueOf(from), Date.valueOf(to));
    }

    @Override
    public Optional<DailyTrainingState> findLatest() {
        return jdbc.query("SELECT *, reasons::text AS reasons_json FROM training_state ORDER BY local_date DESC LIMIT 1",
                this::map).stream().findFirst();
    }

    private DailyTrainingState map(ResultSet rs, int row) throws SQLException {
        return new DailyTrainingState(rs.getDate("local_date").toLocalDate(), TrainingState.valueOf(rs.getString("state")),
                TrainingState.valueOf(rs.getString("raw_state")), nullable(rs, "cardiac_cost_ewma"),
                nullable(rs, "rpe_residual_ewma"), nullable(rs, "form_ewma"), nullable(rs, "wellness_ewma"),
                read(rs.getString("reasons_json")));
    }

    private static Double nullable(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
    }

    private String write(List<String> values) {
        try {
            return objectMapper.writeValueAsString(values != null ? values : List.of());
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private List<String> read(String json) {
        try {
            return json == null ? List.of() : objectMapper.readValue(json, STRINGS);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
