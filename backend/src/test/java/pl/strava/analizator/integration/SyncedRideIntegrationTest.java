package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.infrastructure.persistence.adapter.ActivityRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.mapper.ActivityEntityMapperImpl;

/** The sync's light view of a stored ride and the deleted-on-Strava flag, on real PostgreSQL. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({ActivityRepositoryAdapter.class, ActivityEntityMapperImpl.class, JacksonAutoConfiguration.class})
class SyncedRideIntegrationTest {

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
    private ActivityRepository repository;
    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void findsAHiddenProcessedRideWithoutItsStreams() {
        UUID id = jdbc.queryForObject("""
                INSERT INTO activities (source, external_id, started_at, sport_type, strava_sport_type, name, trainer,
                    commute, device_name, deleted_on_source_at)
                VALUES ('strava', '42', now(), 'cycling', 'Ride', 'Morning', true, false, 'Edge', now()) RETURNING id
                """, UUID.class);
        jdbc.update("INSERT INTO activity_metrics (activity_id, metric_name, value_numeric) VALUES (?, 'tss', 50)", id);

        ActivityRepository.SyncedRide ride = repository.findSyncedRide("42", "strava").orElseThrow();

        assertThat(ride.hidden()).isTrue();
        assertThat(ride.processed()).isFalse(); // no training effect yet
        assertThat(ride.ride().getId()).isEqualTo(id);
        assertThat(ride.ride().getName()).isEqualTo("Morning");
        assertThat(ride.ride().getTrainer()).isTrue();
        assertThat(ride.ride().getDeviceName()).isEqualTo("Edge");
        assertThat(repository.findSyncedRide("43", "strava")).isEmpty();
    }

    @Test
    void markingKeepsTheDateOfAnAlreadyHiddenRide() {
        jdbc.update("""
                INSERT INTO activities (source, external_id, started_at, sport_type, deleted_on_source_at)
                VALUES ('strava', '1', now(), 'cycling', TIMESTAMPTZ '2026-01-01 00:00Z'),
                       ('strava', '2', now(), 'cycling', NULL)
                """);

        assertThat(repository.markDeletedOnSource("strava", List.of("1", "2"))).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT deleted_on_source_at::date::text FROM activities WHERE external_id = '1'",
                String.class)).isEqualTo("2026-01-01");
    }
}
