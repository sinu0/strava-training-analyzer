package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import pl.strava.analizator.infrastructure.persistence.entity.ActivityEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;

/**
 * Reading an activity in a read-write transaction must not write it back: a JSON value without equals looked
 * dirty on every flush, so each read rewrote the row and its ~285 kB of streams (4.7 GB of TOAST bloat).
 */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class ActivityDirtyCheckIntegrationTest {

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
    private ActivityJpaRepository repository;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private PlatformTransactionManager transactionManager;

    @Test
    void readingAnActivityInAWriteTransactionLeavesTheRowUntouched() {
        var tx = new TransactionTemplate(transactionManager);
        UUID id = tx.execute(status -> repository.save(ActivityEntity.builder()
                .name("ride").source("STRAVA").sportType("Ride").externalId("1")
                .startedAt(OffsetDateTime.now()).distanceM(BigDecimal.TEN)
                .streams(ActivityEntity.StreamsJson.builder()
                        .power(new int[]{200, 210}).heartrate(new int[]{140, 141}).time(new int[]{0, 1})
                        .altitude(new double[]{100.5, 101}).lat(new double[]{52.1, 52.2}).lng(new double[]{21.0, 21.1})
                        .build())
                .laps(List.of(Map.of("lap", 1))).splits("[{\"km\":1}]").weather("{\"t\":3}").rawData("{}")
                .photoUrls(List.of("u")).tags(new String[]{"tag"})
                .build()).getId());
        String before = rowVersion(id);

        tx.execute(status -> repository.findById(id).orElseThrow().getName());
        tx.execute(status -> repository.findByStartedAtBetweenOrderByStartedAtDesc(
                OffsetDateTime.now().minusDays(1), OffsetDateTime.now().plusDays(1)).size());

        assertThat(rowVersion(id)).isEqualTo(before);
    }

    @Test
    void changingAStreamValueIsStillSaved() {
        var tx = new TransactionTemplate(transactionManager);
        UUID id = tx.execute(status -> repository.save(ActivityEntity.builder()
                .name("ride").source("STRAVA").sportType("Ride").externalId("2").startedAt(OffsetDateTime.now())
                .streams(ActivityEntity.StreamsJson.builder().power(new int[]{200}).build()).build()).getId());

        tx.execute(status -> {
            repository.findById(id).orElseThrow().getStreams().getPower()[0] = 300;
            return null;
        });

        int[] power = tx.execute(status -> repository.findById(id).orElseThrow().getStreams().getPower());
        assertThat(power).containsExactly(300);
    }

    private String rowVersion(UUID id) {
        return jdbc.queryForObject("select xmin::text from activities where id = ?", String.class, id);
    }
}
