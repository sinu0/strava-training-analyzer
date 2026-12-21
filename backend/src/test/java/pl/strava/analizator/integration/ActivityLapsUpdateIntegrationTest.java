package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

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

import jakarta.persistence.EntityManager;
import pl.strava.analizator.domain.port.ActivityRepository;
import pl.strava.analizator.domain.vo.Lap;
import pl.strava.analizator.infrastructure.persistence.adapter.ActivityRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.entity.ActivityEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;
import pl.strava.analizator.infrastructure.persistence.mapper.ActivityEntityMapperImpl;

/** Recalculated lap metrics are written alone: the ride's streams stay as they were. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({ActivityRepositoryAdapter.class, ActivityEntityMapperImpl.class})
class ActivityLapsUpdateIntegrationTest {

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
    private ActivityRepository repository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void writesTheLapsAndKeepsTheStreams() {
        ActivityEntity ride = jpaRepository.save(ActivityEntity.builder().name("ride").source("STRAVA").sportType("Ride")
                .externalId("laps-1").startedAt(OffsetDateTime.of(2026, 5, 1, 8, 0, 0, 0, ZoneOffset.UTC))
                .streams(ActivityEntity.StreamsJson.builder().power(new int[] {200, 210, 220}).build())
                .build());
        entityManager.flush();
        entityManager.clear();

        repository.updateLaps(ride.getId(), List.of(Lap.builder().lapIndex(0).startIndex(0).endIndex(3)
                .normalizedPowerW((short) 211).intensityClass("ENDURANCE").build()));
        entityManager.flush();
        entityManager.clear();

        var stored = repository.findById(ride.getId()).orElseThrow();
        assertThat(stored.getLaps()).singleElement().satisfies(lap -> {
            assertThat(lap.getNormalizedPowerW()).isEqualTo((short) 211);
            assertThat(lap.getIntensityClass()).isEqualTo("ENDURANCE");
        });
        assertThat(stored.getPowerStream()).containsExactly(200, 210, 220);
    }
}
