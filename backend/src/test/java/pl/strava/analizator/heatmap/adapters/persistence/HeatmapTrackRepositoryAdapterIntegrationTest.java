package pl.strava.analizator.heatmap.adapters.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.jdbc.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import pl.strava.analizator.domain.geo.GeoPoint;
import pl.strava.analizator.heatmap.domain.HeatmapTrack;
import pl.strava.analizator.heatmap.domain.HeatmapTrackSource;
import pl.strava.analizator.heatmap.domain.TrackPart;

/** Real PostgreSQL + Flyway; JDBC slice only, so the JPA schema validation is not involved. */
@Tag("integration")
@Testcontainers
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({HeatmapTrackRepositoryAdapter.class, JacksonAutoConfiguration.class})
class HeatmapTrackRepositoryAdapterIntegrationTest {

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

    private static final String GPS = "{\"lat\": [50.1, 50.2, 50.3], \"lng\": [19.1, 19.2, 19.3], \"time\": [0, 1, 2]}";

    @Autowired
    private HeatmapTrackRepositoryAdapter repository;
    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void pendingCoversMissingNullAndOldVersionsOnlyWhenMatcherEnabled() {
        UUID missing = activity("2024-01-01", GPS);
        UUID nullVersion = activity("2024-01-02", GPS);
        UUID oldVersion = activity("2024-01-03", GPS);
        UUID current = activity("2024-01-04", GPS);
        activity("2024-01-05", null);
        activity("2024-01-06", "{\"power\": [100, 200]}");
        activity("2024-01-07", "{\"lat\": [], \"lng\": []}");
        activity("2024-01-08", "{\"lat\": null, \"lng\": null}");
        repository.save(track(nullVersion, null));
        repository.save(track(oldVersion, 1));
        repository.save(track(current, 2));

        assertThat(repository.findPending(2, true, 10)).extracting(HeatmapTrackSource::activityId)
                .containsExactly(missing, nullVersion, oldVersion);
        assertThat(repository.countPending(2, true)).isEqualTo(3);
        assertThat(repository.findPending(2, false, 10)).extracting(HeatmapTrackSource::activityId)
                .containsExactly(missing);
        assertThat(repository.countPending(2, false)).isEqualTo(1);
        assertThat(repository.findPending(2, true, 2)).hasSize(2);
    }

    @Test
    void pendingSourceCarriesSportDeviceAndZippedTrace() {
        UUID id = activity("2024-01-01", GPS);

        HeatmapTrackSource source = repository.findPending(1, false, 10).get(0);

        assertThat(source.activityId()).isEqualTo(id);
        assertThat(source.stravaSportType()).isEqualTo("Ride");
        assertThat(source.deviceName()).isEqualTo("Garmin Edge 840");
        assertThat(source.trace()).containsExactly(new GeoPoint(50.1, 19.1), new GeoPoint(50.2, 19.2),
                new GeoPoint(50.3, 19.3));
    }

    @Test
    void missingStravaSportTypeFallsBackToGenericSportType() {
        UUID run = jdbc.queryForObject("""
                INSERT INTO activities (source, started_at, sport_type, streams)
                VALUES ('integration', DATE '2024-01-01', 'running', CAST(? AS jsonb)) RETURNING id
                """, UUID.class, GPS);

        HeatmapTrackSource source = repository.findPending(1, false, 10).get(0);

        assertThat(source.activityId()).isEqualTo(run);
        assertThat(source.stravaSportType()).isEqualTo("Run");
    }

    @Test
    void saveUpsertsAndFindAllRoundTripsAtMicroDegrees() {
        UUID id = activity("2024-01-01", GPS);
        repository.save(track(id, null));
        HeatmapTrack replaced = new HeatmapTrack(id, List.of(
                new TrackPart(List.of(new GeoPoint(50.061947, 19.936856), new GeoPoint(-33.856784, -151.215297)), true),
                new TrackPart(List.of(), false)), 3);

        repository.save(replaced);

        List<HeatmapTrack> all = repository.findAll();
        assertThat(all).hasSize(1);
        HeatmapTrack stored = all.get(0);
        assertThat(stored.activityId()).isEqualTo(id);
        assertThat(stored.matcherVersion()).isEqualTo(3);
        assertThat(stored.parts()).extracting(TrackPart::matched).containsExactly(true, false);
        assertThat(stored.parts().get(1).points()).isEmpty();
        List<GeoPoint> points = stored.parts().get(0).points();
        assertThat(points.get(0).lat()).isCloseTo(50.061947, within(1e-9));
        assertThat(points.get(1).lng()).isCloseTo(-151.215297, within(1e-9));
        assertThat(jdbc.queryForObject("SELECT parts::text FROM heatmap_tracks", String.class))
                .startsWith("[{\"m\": true, \"p\": \"");
    }

    @Test
    void invalidateDeleteAllAndCascadeRemoveRows() {
        UUID first = activity("2024-01-01", GPS);
        UUID second = activity("2024-01-02", GPS);
        UUID third = activity("2024-01-03", GPS);
        repository.save(track(first, 1));
        repository.save(track(second, 1));
        repository.save(track(third, 1));

        repository.invalidate(first);
        jdbc.update("DELETE FROM activities WHERE id = ?", second);

        assertThat(repository.findAll()).extracting(HeatmapTrack::activityId).containsExactly(third);
        repository.deleteAll();
        assertThat(repository.findAll()).isEmpty();
        assertThat(jdbc.queryForObject("SELECT to_regclass('heatmap_segments') IS NULL", Boolean.class)).isTrue();
    }

    @Test
    void rideDeletedOnStravaLeavesTheHeatmap() {
        UUID kept = activity("2024-01-01", GPS);
        UUID hidden = activity("2024-01-02", GPS);
        repository.save(track(kept, 1));
        repository.save(track(hidden, 1));

        jdbc.update("UPDATE activities SET deleted_on_source_at = now() WHERE id = ?", hidden);

        assertThat(repository.findAll()).extracting(HeatmapTrack::activityId).containsExactly(kept);
    }

    private UUID activity(String day, String streams) {
        return jdbc.queryForObject("""
                INSERT INTO activities (source, started_at, strava_sport_type, device_name, streams)
                VALUES ('integration', CAST(? AS date), 'Ride', 'Garmin Edge 840', CAST(? AS jsonb)) RETURNING id
                """, UUID.class, day, streams);
    }

    private static HeatmapTrack track(UUID id, Integer version) {
        return new HeatmapTrack(id, List.of(new TrackPart(List.of(new GeoPoint(50.1, 19.1), new GeoPoint(50.2, 19.2)),
                false)), version);
    }
}
