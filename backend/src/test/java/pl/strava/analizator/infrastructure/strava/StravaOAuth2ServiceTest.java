package pl.strava.analizator.infrastructure.strava;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.time.Instant;
import java.util.UUID;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.databind.ObjectMapper;

import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.infrastructure.config.AppConfigStore;
import pl.strava.analizator.infrastructure.config.EncryptionUtil;
import pl.strava.analizator.infrastructure.persistence.jpa.AppConfigJpaRepository;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings("null")
class StravaOAuth2ServiceTest {

    @Mock private AthleteProfileRepository profileRepository;
    @Mock private RestTemplate restTemplate;
    @Mock private AppConfigJpaRepository appConfigJpaRepository;

    private EncryptionUtil encryptionUtil;
    private StravaConfigProvider stravaConfigProvider;
    private StravaOAuth2Service service;
        private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        encryptionUtil = new EncryptionUtil("8f3c1a9e0b7d4c62a5e1f09d3b6c7a48");
        StravaProperties stravaProperties = new StravaProperties(
                "test-client-id", "test-client-secret",
                "http://localhost:8080/api/auth/strava/callback", "verify-token");
        stravaConfigProvider = new StravaConfigProvider(stravaProperties, new AppConfigStore(appConfigJpaRepository, encryptionUtil));
        service = new StravaOAuth2Service(stravaConfigProvider, profileRepository, encryptionUtil, restTemplate, objectMapper);
    }

    @Test
    void getAuthorizationUrlContainsClientId() {
        String url = service.getAuthorizationUrl();
        assertThat(url).contains("client_id=test-client-id");
        assertThat(url).contains("response_type=code");
        assertThat(url).contains("scope=");
        assertThat(url).contains("&state=");
    }

    @Test
    void exchangeCodeRejectsUnknownOauthStateBeforeCallingStrava() {
        assertThatThrownBy(() -> service.exchangeCodeForTokens("auth-code-xyz", "unknown-state"))
                .isInstanceOf(StravaApiException.class)
                .hasMessageContaining("OAuth state");
    }

    @Test
    void exchangeCodeSavesTokensEncrypted() {
        String tokenResponse = """
                {
                  \"access_token\": \"access-123\",
                  \"refresh_token\": \"refresh-456\",
                  \"expires_at\": %d,
                  \"athlete\": {
                    \"id\": 12345,
                    \"firstname\": \"Jan\",
                    \"lastname\": \"Kowalski\",
                    \"email\": \"jan@test.pl\",
                    \"ftp\": 280,
                    \"weight\": 75.5,
                    \"unexpected_field\": \"ignored\"
                  },
                  \"extra_top_level\": true
                }
                """.formatted(Instant.now().plusSeconds(21600).getEpochSecond());

        when(restTemplate.postForObject(anyString(), any(), same(String.class)))
                .thenReturn(tokenResponse);
        when(profileRepository.findByStravaAthleteId(12345L))
                .thenReturn(Optional.empty());
        when(profileRepository.save(any(AthleteProfile.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        AthleteProfile profile = service.exchangeCodeForTokens("auth-code-xyz", newOauthState());

        assertThat(profile.getStravaAthleteId()).isEqualTo(12345L);
        assertThat(profile.getName()).isEqualTo("Jan Kowalski");
        // Tokens should be encrypted (not plaintext)
        assertThat(profile.getStravaAccessToken()).isNotEqualTo("access-123");
        assertThat(profile.getStravaRefreshToken()).isNotEqualTo("refresh-456");
        // But decryptable
        assertThat(encryptionUtil.decrypt(profile.getStravaAccessToken())).isEqualTo("access-123");
        assertThat(encryptionUtil.decrypt(profile.getStravaRefreshToken())).isEqualTo("refresh-456");
    }

    @Test
    void exchangeCodeReusesExistingSingleUserProfileWhenOlderRecordHasNoStravaId() {
        String tokenResponse = """
                {
                  \"access_token\": \"access-123\",
                  \"refresh_token\": \"refresh-456\",
                  \"expires_at\": %d,
                  \"athlete\": {
                    \"id\": 12345,
                    \"firstname\": \"Jan\",
                    \"lastname\": \"Kowalski\",
                    \"email\": \"jan@test.pl\"
                  }
                }
                """.formatted(Instant.now().plusSeconds(21600).getEpochSecond());

        AthleteProfile existing = AthleteProfile.builder()
                .id(UUID.randomUUID())
                .name("Athlete")
                .createdAt(Instant.now().minusSeconds(3600))
                .updatedAt(Instant.now().minusSeconds(1800))
                .build();

        when(restTemplate.postForObject(anyString(), any(), same(String.class)))
                .thenReturn(tokenResponse);
        when(profileRepository.findByStravaAthleteId(12345L)).thenReturn(Optional.empty());
        when(profileRepository.findFirst()).thenReturn(Optional.of(existing));
        when(profileRepository.save(any(AthleteProfile.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        AthleteProfile saved = service.exchangeCodeForTokens("auth-code-xyz", newOauthState());

        assertThat(saved.getId()).isEqualTo(existing.getId());
        assertThat(saved.getStravaAthleteId()).isEqualTo(12345L);
        assertThat(saved.getName()).isEqualTo("Jan Kowalski");
    }

    @Test
    void reconnectKeepsAllExistingProfileFields() {
        String tokenResponse = """
                {"access_token": "a", "refresh_token": "r", "expires_at": %d,
                 "athlete": {"id": 12345, "firstname": "Jan", "lastname": "Kowalski", "ftp": 200, "weight": 90}}
                """.formatted(Instant.now().plusSeconds(21600).getEpochSecond());
        AthleteProfile existing = AthleteProfile.builder()
                .id(UUID.randomUUID()).name("Mariusz").email("m@x.pl")
                .ftpWatts((short) 250).lthrBpm((short) 170).maxHrBpm((short) 190).restingHrBpm((short) 50)
                .weightKg(new java.math.BigDecimal("72.5")).dateOfBirth(java.time.LocalDate.of(1985, 1, 2))
                .heightCm((short) 180).sex("MALE").stravaAthleteId(12345L)
                .createdAt(Instant.parse("2024-01-01T00:00:00Z")).build();
        when(restTemplate.postForObject(anyString(), any(), same(String.class))).thenReturn(tokenResponse);
        when(profileRepository.findByStravaAthleteId(12345L)).thenReturn(Optional.of(existing));
        when(profileRepository.save(any(AthleteProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        AthleteProfile saved = service.exchangeCodeForTokens("code", newOauthState());

        assertThat(saved).usingRecursiveComparison()
                .ignoringFields("stravaAccessToken", "stravaRefreshToken", "stravaTokenExpires", "updatedAt")
                .isEqualTo(existing);
        assertThat(encryptionUtil.decrypt(saved.getStravaAccessToken())).isEqualTo("a");
    }

    @Test
    void exchangeCodeFailsGracefullyOnStravaError() {
        when(restTemplate.postForObject(anyString(), any(), same(String.class)))
                .thenThrow(new RestClientException("Connection refused"));

        assertThatThrownBy(() -> service.exchangeCodeForTokens("bad-code", newOauthState()))
                .isInstanceOf(StravaApiException.class)
                .hasMessageContaining("Failed to exchange token");
    }

    @Test
    void getValidAccessTokenReturnsExistingIfNotExpired() {
        String encryptedToken = encryptionUtil.encrypt("valid-token");
        AthleteProfile profile = AthleteProfile.builder()
                .stravaAccessToken(encryptedToken)
                .stravaTokenExpires(Instant.now().plusSeconds(3600))
                .build();

        String token = service.getValidAccessToken(profile);
        assertThat(token).isEqualTo("valid-token");
    }

    @Test
    void tokenRefreshNetworkAndServerErrorsAreTransientButClientErrorsAreNot() {
        AthleteProfile profile = AthleteProfile.builder()
                .id(java.util.UUID.randomUUID()).stravaAthleteId(99L)
                .stravaAccessToken(encryptionUtil.encrypt("old-token"))
                .stravaRefreshToken(encryptionUtil.encrypt("refresh-token"))
                .stravaTokenExpires(Instant.now().minusSeconds(100))
                .build();
        when(restTemplate.postForObject(anyString(), any(), same(String.class)))
                .thenThrow(new org.springframework.web.client.ResourceAccessException("timeout"))
                .thenThrow(org.springframework.web.client.HttpServerErrorException.create(
                        org.springframework.http.HttpStatus.BAD_GATEWAY, "bad gateway",
                        org.springframework.http.HttpHeaders.EMPTY, new byte[0], null))
                .thenThrow(org.springframework.web.client.HttpClientErrorException.create(
                        org.springframework.http.HttpStatus.BAD_REQUEST, "bad request",
                        org.springframework.http.HttpHeaders.EMPTY, new byte[0], null));

        assertThatThrownBy(() -> service.getValidAccessToken(profile)).isInstanceOf(StravaTransientException.class);
        assertThatThrownBy(() -> service.getValidAccessToken(profile)).isInstanceOf(StravaTransientException.class);
        assertThatThrownBy(() -> service.getValidAccessToken(profile))
                .isInstanceOf(StravaApiException.class).isNotInstanceOf(StravaTransientException.class);
    }

    @Test
    void getValidAccessTokenRefreshesWhenExpired() {
        String encryptedRefresh = encryptionUtil.encrypt("refresh-token");
        AthleteProfile profile = AthleteProfile.builder()
                .id(java.util.UUID.randomUUID())
                .name("Test")
                .stravaAthleteId(99L)
                .stravaAccessToken(encryptionUtil.encrypt("old-token"))
                .stravaRefreshToken(encryptedRefresh)
                .stravaTokenExpires(Instant.now().minusSeconds(100))
                .build();

        String tokenResponse = """
                {
                  \"access_token\": \"new-access-token\",
                  \"refresh_token\": \"new-refresh-token\",
                  \"expires_at\": %d
                }
                """.formatted(Instant.now().plusSeconds(21600).getEpochSecond());

        when(restTemplate.postForObject(anyString(), any(), same(String.class)))
                .thenReturn(tokenResponse);
        when(profileRepository.save(any(AthleteProfile.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        String token = service.getValidAccessToken(profile);
        assertThat(token).isEqualTo("new-access-token");
    }

    @Test
    void tokenRefreshKeepsProfileChangesMadeAfterTheCallerLoadedIt() {
        java.util.UUID id = java.util.UUID.randomUUID();
        AthleteProfile stale = AthleteProfile.builder()
                .id(id).name("Test").ftpWatts((short) 230).stravaAthleteId(99L)
                .stravaAccessToken(encryptionUtil.encrypt("old-token"))
                .stravaRefreshToken(encryptionUtil.encrypt("refresh-token"))
                .stravaTokenExpires(Instant.now().minusSeconds(100))
                .build();
        AthleteProfile stored = AthleteProfile.builder()
                .id(id).name("Test").ftpWatts((short) 250).maxHrBpm((short) 190).stravaAthleteId(99L)
                .stravaAccessToken(stale.getStravaAccessToken())
                .stravaRefreshToken(stale.getStravaRefreshToken())
                .stravaTokenExpires(stale.getStravaTokenExpires())
                .build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(stored));
        when(restTemplate.postForObject(anyString(), any(), same(String.class))).thenReturn("""
                {"access_token": "new-access-token", "refresh_token": "new-refresh-token", "expires_at": %d}
                """.formatted(Instant.now().plusSeconds(21600).getEpochSecond()));
        when(profileRepository.save(any(AthleteProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThat(service.getValidAccessToken(stale)).isEqualTo("new-access-token");

        org.mockito.ArgumentCaptor<AthleteProfile> saved = org.mockito.ArgumentCaptor.forClass(AthleteProfile.class);
        verify(profileRepository).save(saved.capture());
        assertThat(saved.getValue().getFtpWatts()).isEqualTo((short) 250);
        assertThat(saved.getValue().getMaxHrBpm()).isEqualTo((short) 190);
        assertThat(encryptionUtil.decrypt(saved.getValue().getStravaRefreshToken())).isEqualTo("new-refresh-token");
    }

    @Test
    void tokenAlreadyRefreshedByAnotherCallerIsReusedWithoutCallingStrava() {
        AthleteProfile stale = AthleteProfile.builder()
                .id(java.util.UUID.randomUUID()).stravaAthleteId(99L)
                .stravaAccessToken(encryptionUtil.encrypt("old-token"))
                .stravaRefreshToken(encryptionUtil.encrypt("refresh-token"))
                .stravaTokenExpires(Instant.now().minusSeconds(100))
                .build();
        AthleteProfile stored = AthleteProfile.builder()
                .id(stale.getId()).stravaAthleteId(99L)
                .stravaAccessToken(encryptionUtil.encrypt("fresh-token"))
                .stravaRefreshToken(encryptionUtil.encrypt("refresh-token-2"))
                .stravaTokenExpires(Instant.now().plusSeconds(3600))
                .build();
        when(profileRepository.findFirst()).thenReturn(Optional.of(stored));

        assertThat(service.getValidAccessToken(stale)).isEqualTo("fresh-token");
        verify(restTemplate, never()).postForObject(anyString(), any(), same(String.class));
    }

    @Test
    void exchangeCodeSurfacesReadableStravaApiError() {
        when(restTemplate.postForObject(anyString(), any(), same(String.class)))
                .thenReturn("""
                        {
                          \"message\": \"Authorization code invalid\",
                          \"errors\": [
                            {
                              \"resource\": \"AuthorizationCode\",
                              \"field\": \"code\",
                              \"code\": \"invalid\"
                            }
                          ]
                        }
                        """);

        assertThatThrownBy(() -> service.exchangeCodeForTokens("bad-code", newOauthState()))
                .isInstanceOf(StravaApiException.class)
                .hasMessageContaining("Authorization code invalid");
    }

    private String newOauthState() {
        String url = service.getAuthorizationUrl();
        return url.substring(url.indexOf("&state=") + 7);
    }
}
