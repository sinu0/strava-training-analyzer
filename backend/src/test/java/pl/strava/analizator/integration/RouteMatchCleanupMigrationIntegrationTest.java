package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

/** V77 deletes data: only the matches of runs, walks and virtual rides may go. */
@Tag("integration")
@Testcontainers
class RouteMatchCleanupMigrationIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> database = new PostgreSQLContainer<>(DockerImageName.parse(
            System.getenv().getOrDefault("TEST_DATABASE_IMAGE", "stravaanalizator-db:latest"))
            .asCompatibleSubstituteFor("postgres"));

    @Test
    void keepsOutdoorRidesAndDeletesOtherMatchesWithTheirEmptyGroups() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                database.getJdbcUrl(), database.getUsername(), database.getPassword());
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        FluentConfiguration flyway = Flyway.configure().dataSource(dataSource);
        flyway.target("75").load().migrate();
        UUID ride = matchedActivity(jdbc, "cycling");
        matchedActivity(jdbc, "running");
        matchedActivity(jdbc, "virtual_ride");

        flyway.target("77").load().migrate();

        assertThat(jdbc.queryForList("SELECT activity_id FROM matched_routes", UUID.class)).containsExactly(ride);
        assertThat(jdbc.queryForList("SELECT activity_id FROM route_fingerprints", UUID.class)).containsExactly(ride);
        assertThat(jdbc.queryForList("SELECT canonical_activity_id FROM route_groups", UUID.class)).containsExactly(ride);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM activities", Integer.class)).isEqualTo(3);
    }

    private static UUID matchedActivity(JdbcTemplate jdbc, String sportType) {
        UUID activity = UUID.randomUUID();
        UUID group = UUID.randomUUID();
        jdbc.update("INSERT INTO activities (id, external_id, source, sport_type, name, started_at) VALUES (?, ?, 'strava', ?, ?, now())",
                activity, activity.toString(), sportType, sportType);
        jdbc.update("INSERT INTO route_fingerprints (activity_id, algorithm_version, capability) VALUES (?, 1, 'AVAILABLE')", activity);
        jdbc.update("INSERT INTO route_groups (id, family_id, canonical_activity_id, direction_key, algorithm_version) VALUES (?, ?, ?, 'key', 1)",
                group, UUID.randomUUID(), activity);
        jdbc.update("""
                INSERT INTO matched_routes (route_group_id, activity_id, similarity_percent, direction_variant, algorithm_version)
                VALUES (?, ?, 100, 'SAME', 1)
                """, group, activity);
        return activity;
    }
}
