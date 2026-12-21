package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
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

import pl.strava.analizator.quality.adapters.persistence.SensorQualityRepositoryAdapter;
import pl.strava.analizator.quality.domain.SensorType;
import pl.strava.analizator.quality.domain.StreamQuality;
import pl.strava.analizator.quality.domain.StreamVerdict;

/** A ride changed after its sensor check (streams fetched by a repair) counts as not assessed. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SensorQualityRepositoryAdapter.class)
class SensorAssessedRidesIntegrationTest {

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
    private SensorQualityRepositoryAdapter repository;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void aRideChangedSinceItsCheckIsCheckedAgain() {
        UUID unchanged = ride("2026-09-01T00:00:00Z", "2026-09-26T00:00:00Z");
        UUID resynced = ride("2026-11-11T00:00:00Z", "2026-09-26T00:00:00Z");
        UUID neverStamped = ride(null, "2026-09-26T00:00:00Z");

        assertThat(repository.findAssessedStrictness("v1")).containsOnlyKeys(unchanged, neverStamped).doesNotContainKey(resynced);
        // another detector version: nothing counts as assessed
        assertThat(repository.findAssessedStrictness("v2")).isEmpty();
    }

    @Test
    void theStrictDetectorIsRememberedAndAnUnknownOneIsCheckedAgain() {
        UUID ride = ride("2026-09-01T00:00:00Z", "2026-09-26T00:00:00Z");
        jdbc.update("UPDATE activity_stream_quality SET strict = NULL WHERE activity_id = ?", ride);
        assertThat(repository.findAssessedStrictness("v1")).doesNotContainKey(ride);

        repository.saveStreamQuality(ride, new StreamQuality(SensorType.POWER, 10, 0, StreamVerdict.OK, null), 10, 0, "v1", true);

        assertThat(repository.findAssessedStrictness("v1")).containsEntry(ride, true);
    }

    private UUID ride(String updatedAt, String assessedAt) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO activities (id, source, started_at, updated_at) VALUES (?, 'strava', NOW(), ?::timestamptz)",
                id, updatedAt);
        jdbc.update("""
                INSERT INTO activity_stream_quality (activity_id, sensor, checked_samples, flagged_samples, verdict,
                    moving_seconds, break_count, detector_version, strict, assessed_at)
                VALUES (?, 'POWER', 0, 0, 'MISSING', 0, 0, 'v1', FALSE, ?::timestamptz)
                """, id, assessedAt);
        return id;
    }
}
