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

import pl.strava.analizator.records.domain.PersonalRecord;
import pl.strava.analizator.records.domain.PersonalRecordType;
import pl.strava.analizator.records.domain.port.PersonalRecordRepository;
import pl.strava.analizator.records.adapters.persistence.PersonalRecordRepositoryAdapter;
import pl.strava.analizator.records.adapters.persistence.PersonalRecordJpaRepository;
import pl.strava.analizator.records.adapters.persistence.PersonalRecordMapperImpl;

/** deleteAll followed by saves in one transaction replaces the stored records. */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({PersonalRecordRepositoryAdapter.class, PersonalRecordMapperImpl.class, pl.strava.analizator.infrastructure.config.ClockConfig.class})
class PersonalRecordRebuildIntegrationTest {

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
    private PersonalRecordRepository records;
    @Autowired
    private PersonalRecordJpaRepository jpa;

    @Test
    void deleteAllThenSaveReplacesTheRecordsInOneTransaction() {
        records.save(record(PersonalRecordType.LONGEST_DURATION, 420));
        records.save(record(PersonalRecordType.MOST_ELEVATION_SINGLE, 900));
        jpa.flush();

        records.deleteAll();
        records.save(record(PersonalRecordType.LONGEST_DURATION, 180));
        jpa.flush();

        assertThat(records.findAll()).extracting(PersonalRecord::getRecordType, PersonalRecord::getRecordValue)
                .containsExactly(org.assertj.core.groups.Tuple.tuple(PersonalRecordType.LONGEST_DURATION, 180.0));
    }

    private PersonalRecord record(PersonalRecordType type, double value) {
        return PersonalRecord.builder().recordType(type).recordValue(value)
                .achievedAt(LocalDate.of(2024, 6, 1)).build();
    }
}
