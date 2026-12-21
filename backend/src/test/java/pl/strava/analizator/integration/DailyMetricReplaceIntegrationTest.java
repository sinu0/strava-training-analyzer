package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import pl.strava.analizator.domain.model.DailyMetric;
import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.infrastructure.persistence.adapter.DailyMetricRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.mapper.DailyMetricValueEntityMapperImpl;

/** The daily rebuild swaps its rows in one transaction; without the test's own transaction, so a rollback is real. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({DailyMetricRepositoryAdapter.class, DailyMetricValueEntityMapperImpl.class, JacksonAutoConfiguration.class})
class DailyMetricReplaceIntegrationTest {

    private static final LocalDate YESTERDAY = LocalDate.of(2026, 12, 20);
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 21);

    @Container
    static final PostgreSQLContainer<?> database = new PostgreSQLContainer<>(DockerImageName.parse(
            System.getenv().getOrDefault("TEST_DATABASE_IMAGE", "stravaanalizator-db:latest"))
            .asCompatibleSubstituteFor("postgres"));

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", database::getJdbcUrl);
        properties.add("spring.datasource.username", database::getUsername);
        properties.add("spring.datasource.password", database::getPassword);
    }

    @Autowired
    private DailyMetricRepository repository;
    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void storeYesterday() {
        jdbc.update("DELETE FROM daily_metric_values");
        repository.save(YESTERDAY, MetricResult.numeric("ctl", 50));
        repository.save(YESTERDAY, MetricResult.numeric("ftp", 280));
    }

    @Test
    void replacesOnlyTheNamedMetrics() {
        repository.replaceAll(List.of("ctl", "training_load_provenance"), List.of(
                new DailyMetric(TODAY, MetricResult.numeric("ctl", 51.5)),
                new DailyMetric(TODAY, MetricResult.json("training_load_provenance", Map.of("POWER_TSS", 2)))));

        assertThat(repository.findNumericValue(YESTERDAY, "ctl")).isEmpty();
        assertThat(repository.findNumericValue(YESTERDAY, "ftp")).isPresent();
        assertThat(repository.findNumericValue(TODAY, "ctl")).hasValueSatisfying(ctl -> assertThat(ctl).isEqualByComparingTo("51.5"));
        assertThat(repository.findJsonValue(TODAY, "training_load_provenance")).contains(Map.of("POWER_TSS", 2));
    }

    @Test
    void aFailedInsertKeepsTheStoredRows() {
        DailyMetric row = new DailyMetric(TODAY, MetricResult.numeric("ctl", 51));

        assertThatThrownBy(() -> repository.replaceAll(List.of("ctl"), List.of(row, row)))
                .isInstanceOf(DataAccessException.class);

        assertThat(repository.findNumericValue(YESTERDAY, "ctl")).isPresent();
        assertThat(repository.findNumericValue(TODAY, "ctl")).isEmpty();
    }
}
