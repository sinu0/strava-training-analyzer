package pl.strava.analizator.integration;

import static org.assertj.core.api.Assertions.assertThatCode;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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

import pl.strava.analizator.segments.adapters.persistence.SegmentRepositoryAdapter;

/** Every sort of the segment list runs against PostgreSQL (null precedence in a Criteria sort was a 500). */
@Tag("integration")
@Testcontainers
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SegmentRepositoryAdapter.class)
class SegmentListSortIntegrationTest {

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
    private SegmentRepositoryAdapter repository;

    @ParameterizedTest
    @ValueSource(strings = {"recent", "name", "distance", "attempts", "best"})
    void everySortRuns(String sort) {
        assertThatCode(() -> repository.findSegments(null, null, null, null, null, sort, 0, 20)).doesNotThrowAnyException();
    }
}
