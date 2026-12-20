package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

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

import pl.strava.analizator.domain.model.MetricResult;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.infrastructure.persistence.adapter.ActivityMetricRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.mapper.ActivityMetricEntityMapperImpl;
import pl.strava.analizator.infrastructure.persistence.entity.ActivityEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;

/** Stored power curves are read for many activities in one query and parsed into BestEfforts. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({ActivityMetricRepositoryAdapter.class, ActivityMetricEntityMapperImpl.class})
class ActivityMetricPowerCurveIntegrationTest {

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
    private ActivityMetricRepository metricRepository;

    @Test
    void findPowerCurvesReturnsOnlyStoredCurvesOfRequestedActivities() {
        UUID withCurve = save("a");
        UUID otherCurve = save("b");
        UUID noCurve = save("c");
        UUID notRequested = save("d");
        metricRepository.save(withCurve, MetricResult.json("power_curve", Map.of("efforts", Map.of("300", 310.5, "5", 900))));
        metricRepository.save(otherCurve, MetricResult.json("power_curve", Map.of("efforts", Map.of("60", 400.0))));
        metricRepository.save(notRequested, MetricResult.json("power_curve", Map.of("efforts", Map.of("60", 1.0))));
        metricRepository.save(noCurve, MetricResult.numeric("training_stress_score", BigDecimal.TEN));

        var curves = metricRepository.findPowerCurves(List.of(withCurve, otherCurve, noCurve));

        assertThat(curves).containsOnlyKeys(withCurve, otherCurve);
        assertThat(curves.get(withCurve).getEffort(300)).isEqualTo(310.5);
        assertThat(curves.get(withCurve).getEffort(5)).isEqualTo(900.0);
        assertThat(curves.get(otherCurve).getEffort(60)).isEqualTo(400.0);
        assertThat(metricRepository.findPowerCurves(List.of())).isEmpty();
    }

    private UUID save(String name) {
        return jpaRepository.save(ActivityEntity.builder().name(name).source("STRAVA").sportType("Ride")
                .externalId(name).startedAt(OffsetDateTime.of(2024, 5, 1, 0, 0, 0, 0, ZoneOffset.UTC))
                .distanceM(BigDecimal.valueOf(40_000)).movingTimeSec(3_600).build()).getId();
    }
}
