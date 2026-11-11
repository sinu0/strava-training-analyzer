package pl.strava.analizator.infrastructure.config;

import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.infrastructure.persistence.entity.AppConfigEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.AppConfigJpaRepository;

/**
 * With ENCRYPTION_KEY_PREVIOUS set, rewrites every stored secret to the current key on start.
 * Idempotent: values already on the current key are left alone, so the variable can stay until removed.
 */
@Component
@RequiredArgsConstructor
public class EncryptionKeyRotation implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(EncryptionKeyRotation.class);

    private final EncryptionUtil encryption;
    private final AthleteProfileRepository profiles;
    private final AppConfigJpaRepository config;

    @Override
    public void run(ApplicationArguments args) {
        if (!encryption.hasPreviousKey()) {
            return;
        }
        int rewritten = rotateProfileTokens();
        for (AppConfigEntity entry : config.findAll()) {
            if (!entry.isEncrypted()) continue;
            String value = encryption.reencryptIfPrevious(entry.getConfigValue());
            if (value == null) continue;
            entry.setConfigValue(value);
            entry.setUpdatedAt(Instant.now());
            config.save(entry);
            rewritten++;
        }
        log.info("Encryption key rotation: {} stored secret(s) re-encrypted; ENCRYPTION_KEY_PREVIOUS can now be removed",
                rewritten);
    }

    private int rotateProfileTokens() {
        AthleteProfile profile = profiles.findFirst().orElse(null);
        if (profile == null) return 0;
        String access = encryption.reencryptIfPrevious(profile.getStravaAccessToken());
        String refresh = encryption.reencryptIfPrevious(profile.getStravaRefreshToken());
        if (access == null && refresh == null) return 0;
        profiles.save(profile.toBuilder()
                .stravaAccessToken(access != null ? access : profile.getStravaAccessToken())
                .stravaRefreshToken(refresh != null ? refresh : profile.getStravaRefreshToken())
                .build());
        return (access != null ? 1 : 0) + (refresh != null ? 1 : 0);
    }
}
