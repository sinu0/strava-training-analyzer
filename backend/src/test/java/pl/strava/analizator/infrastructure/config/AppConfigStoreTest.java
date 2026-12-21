package pl.strava.analizator.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import pl.strava.analizator.infrastructure.persistence.entity.AppConfigEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.AppConfigJpaRepository;

class AppConfigStoreTest {

    private final Map<String, AppConfigEntity> rows = new HashMap<>();
    private final AppConfigJpaRepository repository = mock(AppConfigJpaRepository.class);
    private final AppConfigStore store = new AppConfigStore(repository, new EncryptionUtil("8f3c1a9e0b7d4c62a5e1f09d3b6c7a48"));

    @BeforeEach
    void setUp() {
        when(repository.findByConfigKey(any())).thenAnswer(call -> Optional.ofNullable(rows.get(call.<String>getArgument(0))));
        when(repository.save(any())).thenAnswer(call -> {
            AppConfigEntity row = call.getArgument(0);
            rows.put(row.getConfigKey(), row);
            return row;
        });
    }

    @Test
    void secretsAreEncryptedAtRest() {
        store.saveSecret("k", "key-1");

        assertThat(rows.get("k").isEncrypted()).isTrue();
        assertThat(rows.get("k").getConfigValue()).doesNotContain("key-1");
        assertThat(store.find("k")).contains("key-1");
    }

    @Test
    void plainValuesAndMissingOnes() {
        store.save("k", "v1");
        store.save("k", "v2");

        assertThat(store.find("k")).contains("v2");
        assertThat(rows.get("k").isEncrypted()).isFalse();
        store.save("k", " ");
        assertThat(store.find("k")).isEmpty();
        assertThat(store.find("other")).isEmpty();
    }
}
