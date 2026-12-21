package pl.strava.analizator.infrastructure.strava;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import pl.strava.analizator.infrastructure.config.AppConfigStore;
import pl.strava.analizator.infrastructure.config.EncryptionUtil;
import pl.strava.analizator.infrastructure.persistence.entity.AppConfigEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.AppConfigJpaRepository;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings("null")
class StravaConfigProviderRedirectUriTest {

    private static final String ENV_URI = "https://env.example/cb";
    private static final String KEY = "strava.redirect_uri";

    @Mock private AppConfigJpaRepository repo;
    private StravaConfigProvider provider;

    @BeforeEach
    void setUp() {
        provider = new StravaConfigProvider(new StravaProperties("id", "secret", ENV_URI, "t"),
                new AppConfigStore(repo, new EncryptionUtil("8f3c1a9e0b7d4c62a5e1f09d3b6c7a48")));
    }

    private AppConfigEntity row(String value) {
        return AppConfigEntity.builder().configKey(KEY).configValue(value).encrypted(false).build();
    }

    @Test
    void dbValueWinsOverEnvDefault() {
        when(repo.findByConfigKey(KEY)).thenReturn(Optional.of(row("https://db.example/cb")));
        assertThat(provider.redirectUri()).isEqualTo("https://db.example/cb");
        assertThat(provider.getCurrentConfig().redirectUriSource()).isEqualTo("db");
    }

    @Test
    void fallsBackToEnvDefault() {
        assertThat(provider.redirectUri()).isEqualTo(ENV_URI);
        assertThat(provider.getCurrentConfig().redirectUri()).isEqualTo(ENV_URI);
        assertThat(provider.getCurrentConfig().redirectUriSource()).isEqualTo("env");
    }

    @Test
    void authorizationUrlEncodesRedirectUri() {
        assertThat(provider.authorizationUrl()).contains("redirect_uri=https%3A%2F%2Fenv.example%2Fcb&");
    }

    @Test
    void savesValidUriAndBlankClearsIt() {
        provider.saveConfig(null, null, null, " https://x.example/cb ");
        verify(repo).save(org.mockito.ArgumentMatchers.argThat(e -> "https://x.example/cb".equals(e.getConfigValue())));

        AppConfigEntity existing = row("https://old.example/cb");
        when(repo.findByConfigKey(KEY)).thenReturn(Optional.of(existing));
        provider.saveConfig(null, null, null, "  ");
        verify(repo).delete(existing);
    }

    @Test
    void rejectsInvalidUris() {
        for (String bad : new String[] {"ftp://x.example/cb", "/relative", "not a url", "https://x.example/" + "a".repeat(500)}) {
            assertThatThrownBy(() -> provider.saveConfig(null, null, null, bad))
                    .isInstanceOf(ResponseStatusException.class);
        }
    }
}
