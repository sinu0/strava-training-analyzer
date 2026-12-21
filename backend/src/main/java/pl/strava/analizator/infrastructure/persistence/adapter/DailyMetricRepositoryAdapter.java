package pl.strava.analizator.infrastructure.persistence.adapter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.DailyMetric;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.vo.DateRange;
import pl.strava.analizator.infrastructure.persistence.entity.DailyMetricValueEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.DailyMetricValueJpaRepository;
import pl.strava.analizator.infrastructure.persistence.mapper.DailyMetricValueEntityMapper;

@Component
@RequiredArgsConstructor
public class DailyMetricRepositoryAdapter implements DailyMetricRepository {

    private static final int BATCH_SIZE = 1000;

    private final DailyMetricValueJpaRepository jpaRepository;
    private final DailyMetricValueEntityMapper mapper;
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void save(LocalDate date, MetricResult result) {
        Optional<DailyMetricValueEntity> existing =
                jpaRepository.findByDateAndMetricName(date, result.getMetricName());

        DailyMetricValueEntity entity;
        if (existing.isPresent()) {
            entity = existing.get();
            entity.setValueNumeric(result.getNumericValue());
            entity.setValueJson(result.getJsonValue());
            entity.setCalculatorVersion(result.getCalculatorVersion());
            entity.setInputFingerprint(result.getInputFingerprint());
            entity.setAsOf(result.getAsOf() != null ? result.getAsOf() : date);
            entity.setCalculatedAt(result.getCalculatedAt());
        } else {
            entity = mapper.toEntity(result);
            entity.setDate(date);
            if (entity.getAsOf() == null) entity.setAsOf(date);
        }
        jpaRepository.save(entity);
    }

    @Override
    public Optional<BigDecimal> findNumericValue(LocalDate date, String metricName) {
        return jpaRepository.findByDateAndMetricName(date, metricName)
                .map(DailyMetricValueEntity::getValueNumeric);
    }

    @Override
    public Optional<Map<String, Object>> findJsonValue(LocalDate date, String metricName) {
        return jpaRepository.findByDateAndMetricName(date, metricName)
                .map(DailyMetricValueEntity::getValueJson);
    }

    @Override
    public Map<LocalDate, BigDecimal> findNumericSeries(String metricName, DateRange range) {
        List<DailyMetricValueEntity> entities =
                jpaRepository.findByMetricNameAndDateBetweenOrderByDateAsc(
                        metricName, range.getFrom(), range.getTo());

        Map<LocalDate, BigDecimal> result = new LinkedHashMap<>();
        for (DailyMetricValueEntity entity : entities) {
            if (entity.getValueNumeric() != null) {
                result.put(entity.getDate(), entity.getValueNumeric());
            }
        }
        return result;
    }

    /** Plain JDBC: a rebuild writes tens of thousands of rows, too many to hold as managed entities. */
    @Override
    @Transactional
    public void replaceAll(Collection<String> metricNames, List<DailyMetric> rows) {
        jdbc.update("DELETE FROM daily_metric_values WHERE metric_name = ANY (?)",
                (Object) metricNames.toArray(String[]::new));
        jdbc.batchUpdate("""
                INSERT INTO daily_metric_values (date, metric_name, value_numeric, value_json, calculator_version,
                    input_fingerprint, as_of, calculated_at)
                VALUES (?, ?, ?, CAST(? AS jsonb), ?, ?, ?, ?)
                """, rows, BATCH_SIZE, (statement, row) -> {
            MetricResult result = row.result();
            statement.setObject(1, row.date());
            statement.setString(2, result.getMetricName());
            statement.setBigDecimal(3, result.getNumericValue());
            statement.setString(4, toJson(result.getJsonValue()));
            statement.setString(5, result.getCalculatorVersion());
            statement.setString(6, result.getInputFingerprint());
            statement.setObject(7, result.getAsOf() != null ? result.getAsOf() : row.date());
            statement.setObject(8, LocalDateTime.ofInstant(result.getCalculatedAt(), ZoneOffset.UTC));
        });
    }

    private String toJson(Map<String, Object> value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize a daily metric", exception);
        }
    }
}
