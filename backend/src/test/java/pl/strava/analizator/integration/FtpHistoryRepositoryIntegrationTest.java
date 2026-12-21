package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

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

import pl.strava.analizator.domain.port.FtpHistoryRepository;
import pl.strava.analizator.infrastructure.persistence.adapter.FtpHistoryRepositoryAdapter;
import pl.strava.analizator.infrastructure.persistence.jpa.FtpHistoryJpaRepository;

/** FTP valid on a date is the latest row from that date or before; one row per day. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(FtpHistoryRepositoryAdapter.class)
class FtpHistoryRepositoryIntegrationTest {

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
    private FtpHistoryRepository repository;

    @Autowired
    private FtpHistoryJpaRepository jpaRepository;

    @Test
    void looksUpTheFtpValidOnADateAndReplacesASameDayChange() {
        assertThat(repository.isEmpty()).isTrue();
        repository.saveForDay(LocalDate.of(2026, 6, 1), (short) 230, "profile");
        repository.saveForDay(LocalDate.of(2026, 12, 21), (short) 270, "profile");
        repository.saveForDay(LocalDate.of(2026, 12, 21), (short) 280, "profile");

        assertThat(repository.isEmpty()).isFalse();
        assertThat(jpaRepository.count()).isEqualTo(2);
        assertThat(repository.findFtpOn(LocalDate.of(2026, 5, 31))).isEmpty();
        assertThat(repository.findFtpOn(LocalDate.of(2026, 6, 1))).contains((short) 230);
        assertThat(repository.findFtpOn(LocalDate.of(2026, 12, 20))).contains((short) 230);
        assertThat(repository.findFtpOn(LocalDate.of(2026, 12, 21))).contains((short) 280);
        assertThat(repository.findFtpOn(LocalDate.of(2027, 1, 1))).contains((short) 280);
    }
}
