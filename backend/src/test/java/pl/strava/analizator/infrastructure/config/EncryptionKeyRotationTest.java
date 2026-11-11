package pl.strava.analizator.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.infrastructure.persistence.entity.AppConfigEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.AppConfigJpaRepository;

class EncryptionKeyRotationTest {

    private static final String NEW_KEY = "8f3c1a9e0b7d4c62a5e1f09d3b6c7a48";
    private static final String OLD_KEY = EncryptionUtil.PUBLIC_DEFAULT_KEY;

    private final AthleteProfileRepository profiles = mock(AthleteProfileRepository.class);
    private final AppConfigJpaRepository config = mock(AppConfigJpaRepository.class);

    @Test
    void rewritesTokensAndEncryptedSettingsToTheNewKey() throws Exception {
        EncryptionUtil old = EncryptionUtil.withKeyForMigration(OLD_KEY);
        EncryptionUtil rotated = new EncryptionUtil(NEW_KEY, OLD_KEY);
        when(profiles.findFirst()).thenReturn(Optional.of(AthleteProfile.builder().id(UUID.randomUUID())
                .ftpWatts((short) 230)
                .stravaAccessToken(old.encrypt("access")).stravaRefreshToken(old.encrypt("refresh")).build()));
        AppConfigEntity secret = AppConfigEntity.builder().id(UUID.randomUUID()).configKey("strava.client-secret")
                .configValue(old.encrypt("s3cret")).encrypted(true).updatedAt(Instant.now()).build();
        AppConfigEntity plain = AppConfigEntity.builder().id(UUID.randomUUID()).configKey("strava.client-id")
                .configValue("123").encrypted(false).updatedAt(Instant.now()).build();
        when(config.findAll()).thenReturn(List.of(secret, plain));

        new EncryptionKeyRotation(rotated, profiles, config).run(null);

        EncryptionUtil current = new EncryptionUtil(NEW_KEY);
        ArgumentCaptor<AthleteProfile> saved = ArgumentCaptor.forClass(AthleteProfile.class);
        verify(profiles).save(saved.capture());
        assertThat(current.decrypt(saved.getValue().getStravaRefreshToken())).isEqualTo("refresh");
        assertThat(current.decrypt(saved.getValue().getStravaAccessToken())).isEqualTo("access");
        assertThat(saved.getValue().getFtpWatts()).isEqualTo((short) 230);
        assertThat(current.decrypt(secret.getConfigValue())).isEqualTo("s3cret");
        verify(config).save(secret);
        verify(config, never()).save(plain);
    }

    @Test
    void doesNothingWithoutAPreviousKey() throws Exception {
        new EncryptionKeyRotation(new EncryptionUtil(NEW_KEY), profiles, config).run(null);

        verifyNoInteractions(profiles, config);
        verify(profiles, never()).save(any());
    }
}
