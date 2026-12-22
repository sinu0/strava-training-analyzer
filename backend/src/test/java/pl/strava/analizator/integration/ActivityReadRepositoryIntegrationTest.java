package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.infrastructure.persistence.adapter.ActivityReadRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.entity.ActivityEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;

/** Summary rows over a date range: totals over many rides must not load (and parse) every ride's streams. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(ActivityReadRepositoryAdapter.class)
class ActivityReadRepositoryIntegrationTest {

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
    private ActivityJpaRepository jpaRepository;
    @Autowired
    private ActivityReadRepository readRepository;

    private static final OffsetDateTime FROM = OffsetDateTime.of(2024, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC);
    private static final OffsetDateTime TO = OffsetDateTime.of(2025, 1, 1, 0, 0, 0, 0, ZoneOffset.UTC);

    @Test
    void returnsEveryRideInTheHalfOpenRangeNewestFirstWithoutPaging() {
        save("before", FROM.minusSeconds(1));
        save("first", FROM);
        for (int day = 1; day <= 30; day++) save("ride " + day, FROM.plusDays(day));
        save("last", TO.minusSeconds(1));
        // [from, to): a ride at exactly `to` belongs to the next range (callers pass the start of the next day)
        save("at to", TO);
        save("after", TO.plusSeconds(1));

        var rides = readRepository.findCoresBetween(FROM, TO);

        assertThat(rides).hasSize(32);
        assertThat(rides.getFirst().getName()).isEqualTo("last");
        assertThat(rides.getLast().getName()).isEqualTo("first");
        assertThat(rides).extracting(ActivityCoreView::getName).doesNotContain("before", "at to", "after");
    }

    @Test
    void findAllCoresReturnsEveryRideNewestFirst() {
        save("old", OffsetDateTime.of(1999, 5, 1, 0, 0, 0, 0, ZoneOffset.UTC));
        save("new", OffsetDateTime.of(2031, 5, 1, 0, 0, 0, 0, ZoneOffset.UTC));

        assertThat(readRepository.findAllCores()).extracting(ActivityCoreView::getName).containsExactly("new", "old");
    }

    @Test
    void returnsTheFieldsThatDecideIndoorVersusOutdoor() {
        jpaRepository.save(ActivityEntity.builder().name("zwift").source("STRAVA").sportType("virtual_ride")
                .stravaSportType("VirtualRide").trainer(true).deviceName("Zwift")
                .externalId("zwift").startedAt(FROM.plusDays(1)).build());

        var ride = readRepository.findCoresBetween(FROM, TO).getFirst();

        assertThat(ride.getStravaSportType()).isEqualTo("VirtualRide");
        assertThat(ride.getTrainer()).isTrue();
        assertThat(ride.getDeviceName()).isEqualTo("Zwift");
        assertThat(ride.isIndoor()).isTrue();
        assertThat(ride.isOutdoorCycling()).isFalse();
        assertThat(readRepository.findCoreById(ride.getId()).orElseThrow().getDeviceName()).isEqualTo("Zwift");
    }

    @Test
    void findsPhotosOnlyOfRidesThatHaveThem() {
        save("no photos", FROM);
        jpaRepository.save(ActivityEntity.builder().name("empty").source("STRAVA").sportType("Ride")
                .externalId("empty").startedAt(FROM).photoUrls(List.of()).build());
        UUID withPhotos = jpaRepository.save(ActivityEntity.builder().name("photos").source("STRAVA").sportType("Ride")
                .externalId("photos").startedAt(FROM).photoUrls(List.of("https://a/1.jpg", "https://a/2.jpg")).build()).getId();

        assertThat(readRepository.findPhotoUrls()).containsExactlyEntriesOf(Map.of(withPhotos, List.of("https://a/1.jpg", "https://a/2.jpg")));
    }

    private void save(String name, OffsetDateTime startedAt) {
        jpaRepository.save(ActivityEntity.builder().name(name).source("STRAVA").sportType("Ride")
                .externalId(name).startedAt(startedAt).distanceM(BigDecimal.valueOf(40_000)).movingTimeSec(3_600).build());
    }
}
