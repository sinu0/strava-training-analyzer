package pl.strava.analizator.infrastructure.config;

import java.time.Instant;
import java.util.Optional;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.infrastructure.persistence.entity.AppConfigEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.AppConfigJpaRepository;

/** Settings saved in the app (table `app_config`); secrets are encrypted with ENCRYPTION_KEY. */
@Component
@RequiredArgsConstructor
public class AppConfigStore {

    private final AppConfigJpaRepository repository;
    private final EncryptionUtil encryption;

    /** The saved value, decrypted when it is a secret; empty when missing or blank. */
    public Optional<String> find(String key) {
        return repository.findByConfigKey(key)
                .filter(entity -> entity.getConfigValue() != null && !entity.getConfigValue().isBlank())
                .map(entity -> entity.isEncrypted() ? encryption.decrypt(entity.getConfigValue()) : entity.getConfigValue());
    }

    public void save(String key, String value) {
        upsert(key, value, false);
    }

    public void saveSecret(String key, String value) {
        upsert(key, encryption.encrypt(value), true);
    }

    public void delete(String key) {
        repository.findByConfigKey(key).ifPresent(repository::delete);
    }

    private void upsert(String key, String storedValue, boolean encrypted) {
        AppConfigEntity entity = repository.findByConfigKey(key)
                .orElseGet(() -> AppConfigEntity.builder().configKey(key).build());
        entity.setConfigValue(storedValue);
        entity.setEncrypted(encrypted);
        entity.setUpdatedAt(Instant.now());
        repository.save(entity);
    }
}
