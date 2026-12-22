package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import pl.strava.analizator.elevation.application.ElevationService;
import pl.strava.analizator.health.application.HealthService;
import pl.strava.analizator.routes.application.RoutePlannerService;
import pl.strava.analizator.routes.domain.PlannedRoute;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.DailySummaryRepository;
import pl.strava.analizator.routes.domain.port.RouteRoutingPort;
import pl.strava.analizator.infrastructure.persistence.adapter.DailySummaryRepositoryAdapter;
import pl.strava.analizator.routes.adapters.persistence.PlannedRouteRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.mapper.DailySummaryEntityMapperImpl;

/**
 * Services that create rows of entities with a database-generated UUID: an id set in code made
 * Hibernate merge a row that does not exist (ObjectOptimisticLockingFailureException), so nothing was ever saved.
 */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({PlannedRouteRepositoryAdapter.class, RoutePlannerService.class,
        DailySummaryRepositoryAdapter.class, DailySummaryEntityMapperImpl.class, HealthService.class,
        JacksonAutoConfiguration.class, GeneratedIdSaveIntegrationTest.FixedClock.class})
class GeneratedIdSaveIntegrationTest {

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

    @TestConfiguration
    static class FixedClock {
        @Bean
        Clock clock() {
            return Clock.fixed(Instant.parse("2026-12-20T08:00:00Z"), ZoneOffset.UTC);
        }
    }

    @MockitoBean
    private AthleteProfileRepository profileRepository;
    @MockitoBean
    private RouteRoutingPort routeRoutingPort;
    @MockitoBean
    private ElevationService elevationService;

    @Autowired
    private RoutePlannerService routePlannerService;
    @Autowired
    private HealthService healthService;
    @Autowired
    private DailySummaryRepository dailySummaryRepository;

    @Test
    void createRoutePersistsANewRoute() {
        PlannedRoute saved = routePlannerService.createRoute(new RoutePlannerService.CreateRouteRequest(
                "Pętla", "test", List.of(),
                List.of(new double[]{50.06, 19.94}, new double[]{50.07, 19.98}, new double[]{50.06, 19.94}),
                List.of()));

        assertThat(saved.getId()).isNotNull();
        assertThat(routePlannerService.listRoutes()).extracting(PlannedRoute::getId).contains(saved.getId());
    }

    @Test
    void firstHealthEntryOfTheDayIsSaved() {
        healthService.updateHealthMetrics(new pl.strava.analizator.health.application.dto.HealthMetricsRequest(null, (short) 48, null, null, null, null));

        assertThat(dailySummaryRepository.findByDate(LocalDate.of(2026, 12, 20)))
                .hasValueSatisfying(summary -> assertThat(summary.getRestingHrBpm()).isEqualTo((short) 48));
    }
}
