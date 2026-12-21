package pl.strava.analizator.infrastructure.strava;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.infrastructure.config.EncryptionUtil;
import pl.strava.analizator.infrastructure.strava.dto.StravaAthleteDto;
import pl.strava.analizator.infrastructure.strava.dto.StravaTokenResponse;

@Service
@RequiredArgsConstructor
public class StravaOAuth2Service {

    private static final Logger log = LoggerFactory.getLogger(StravaOAuth2Service.class);
    private static final Duration OAUTH_STATE_TTL = Duration.ofMinutes(10);

    private final StravaConfigProvider stravaConfigProvider;
    private final AthleteProfileRepository profileRepository;
    private final EncryptionUtil encryptionUtil;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, Instant> pendingOauthStates = new ConcurrentHashMap<>();

    public String getAuthorizationUrl() {
        removeExpiredOauthStates();
        byte[] stateBytes = new byte[32];
        secureRandom.nextBytes(stateBytes);
        String state = Base64.getUrlEncoder().withoutPadding().encodeToString(stateBytes);
        pendingOauthStates.put(state, Instant.now());
        return stravaConfigProvider.authorizationUrl() + "&state=" + state;
    }

    public AthleteProfile exchangeCodeForTokens(String code, String state) {
        validateOauthState(state);
        StravaTokenResponse tokenResponse = requestToken(Map.of(
                "grant_type", "authorization_code",
                "code", code
        ));

        return saveTokensAndProfile(tokenResponse);
    }

    private void validateOauthState(String state) {
        removeExpiredOauthStates();
        Instant issuedAt = state != null ? pendingOauthStates.remove(state) : null;
        if (issuedAt == null || issuedAt.plus(OAUTH_STATE_TTL).isBefore(Instant.now())) {
            throw new StravaApiException("Invalid or expired OAuth state");
        }
    }

    private void removeExpiredOauthStates() {
        Instant oldestAccepted = Instant.now().minus(OAUTH_STATE_TTL);
        pendingOauthStates.entrySet().removeIf(entry -> entry.getValue().isBefore(oldestAccepted));
    }

    /**
     * Synchronized + reload: the caller's profile may be stale (an import holds it for hours), and Strava
     * rotates the refresh token, so two parallel refreshes or a save of the old copy would lose data.
     */
    public synchronized String getValidAccessToken(AthleteProfile profile) {
        AthleteProfile current = profileRepository.findFirst().orElse(profile);
        if (current.getStravaTokenExpires() != null
                && Instant.now().isBefore(current.getStravaTokenExpires().minusSeconds(60))) {
            return encryptionUtil.decrypt(current.getStravaAccessToken());
        }
        return refreshAccessToken(current);
    }

    private String refreshAccessToken(AthleteProfile profile) {
        String refreshToken = encryptionUtil.decrypt(profile.getStravaRefreshToken());
        log.info("Refreshing Strava token for athlete {}", profile.getStravaAthleteId());

        StravaTokenResponse tokenResponse = requestToken(Map.of(
                "grant_type", "refresh_token",
                "refresh_token", refreshToken
        ));

        AthleteProfile updated = profile.toBuilder()
                .stravaAccessToken(encryptionUtil.encrypt(tokenResponse.getAccessToken()))
                .stravaRefreshToken(encryptionUtil.encrypt(tokenResponse.getRefreshToken()))
                .stravaTokenExpires(Instant.ofEpochSecond(tokenResponse.getExpiresAt()))
                .updatedAt(Instant.now())
                .build();

        profileRepository.save(updated);
        return tokenResponse.getAccessToken();
    }

    private StravaTokenResponse requestToken(Map<String, String> extraParams) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("client_id", stravaConfigProvider.clientId());
        body.add("client_secret", stravaConfigProvider.clientSecret());
        extraParams.forEach(body::add);

        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(body, headers);

        try {
            @SuppressWarnings("null")
            String rawResponse = restTemplate.postForObject(
                    stravaConfigProvider.tokenUrl(), request, String.class);
            if (rawResponse == null || rawResponse.isBlank()) {
                throw new StravaApiException("Empty token response from Strava");
            }
            return parseTokenResponse(rawResponse);
        } catch (org.springframework.web.client.ResourceAccessException
                 | org.springframework.web.client.HttpServerErrorException e) {
            // network error or 5xx: the job should be retried, not failed
            throw new StravaTransientException("Strava token endpoint temporarily unavailable: " + e.getMessage(), e);
        } catch (RestClientException e) {
            throw new StravaApiException("Failed to exchange token with Strava: " + e.getMessage(), e);
        }
    }

    private StravaTokenResponse parseTokenResponse(String rawResponse) {
        try {
            JsonNode root = objectMapper.readTree(rawResponse);
            if (root.hasNonNull("message") && !root.hasNonNull("access_token")) {
                String message = root.path("message").asText("Unknown Strava API error");
                throw new StravaApiException("Failed to exchange token with Strava: " + message);
            }

            StravaTokenResponse response = objectMapper.treeToValue(root, StravaTokenResponse.class);
            if (response.getAccessToken() == null || response.getRefreshToken() == null || response.getExpiresAt() <= 0) {
                throw new StravaApiException("Failed to exchange token with Strava: incomplete token response");
            }
            return response;
        } catch (JsonProcessingException e) {
            throw new StravaApiException(
                    "Failed to exchange token with Strava: could not parse response body: " + abbreviate(rawResponse), e);
        }
    }

    private String abbreviate(String rawResponse) {
        String compact = rawResponse.replaceAll("\\s+", " ").trim();
        return compact.length() <= 240 ? compact : compact.substring(0, 240) + "...";
    }

    private AthleteProfile saveTokensAndProfile(StravaTokenResponse tokenResponse) {
        StravaAthleteDto athlete = tokenResponse.getAthlete();

        AthleteProfile existing = athlete != null
            ? profileRepository.findByStravaAthleteId(athlete.getId())
                .or(() -> profileRepository.findFirst())
                .orElse(null)
            : profileRepository.findFirst().orElse(null);

        String name = athlete != null
                ? (athlete.getFirstName() + " " + athlete.getLastName()).trim()
                : "Athlete";

        AthleteProfile.AthleteProfileBuilder builder = AthleteProfile.builder()
                .stravaAthleteId(athlete != null ? athlete.getId() : null)
                .stravaAccessToken(encryptionUtil.encrypt(tokenResponse.getAccessToken()))
                .stravaRefreshToken(encryptionUtil.encrypt(tokenResponse.getRefreshToken()))
                .stravaTokenExpires(Instant.ofEpochSecond(tokenResponse.getExpiresAt()))
                .updatedAt(Instant.now());

        if (existing != null) {
            String existingName = existing.getName();
            boolean shouldUseStravaName = existingName == null
                || existingName.isBlank()
                || "Athlete".equalsIgnoreCase(existingName.trim());

            builder.id(existing.getId())
                .name(shouldUseStravaName ? name : existing.getName())
                    .email(existing.getEmail() != null ? existing.getEmail() : (athlete != null ? athlete.getEmail() : null))
                    .ftpWatts(existing.getFtpWatts() != null ? existing.getFtpWatts()
                            : (athlete != null && athlete.getFtp() != null ? athlete.getFtp().shortValue() : null))
                    .lthrBpm(existing.getLthrBpm())
                    .maxHrBpm(existing.getMaxHrBpm())
                    .restingHrBpm(existing.getRestingHrBpm())
                    .weightKg(existing.getWeightKg() != null ? existing.getWeightKg()
                            : (athlete != null && athlete.getWeight() != null ? java.math.BigDecimal.valueOf(athlete.getWeight()) : null))
                    .dateOfBirth(existing.getDateOfBirth())
                    .createdAt(existing.getCreatedAt());
        } else {
            builder.name(name)
                    .email(athlete != null ? athlete.getEmail() : null)
                    .ftpWatts(athlete != null && athlete.getFtp() != null ? athlete.getFtp().shortValue() : null)
                    .weightKg(athlete != null && athlete.getWeight() != null ? java.math.BigDecimal.valueOf(athlete.getWeight()) : null)
                    .createdAt(Instant.now());
        }

        return profileRepository.save(builder.build());
    }
}
