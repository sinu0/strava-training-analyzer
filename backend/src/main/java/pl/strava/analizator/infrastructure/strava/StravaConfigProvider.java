package pl.strava.analizator.infrastructure.strava;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.web.server.ResponseStatusException;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.StravaConfigPort;
import pl.strava.analizator.application.dto.StravaConfigDto;
import pl.strava.analizator.infrastructure.config.AppConfigStore;
import pl.strava.analizator.infrastructure.strava.StravaProperties;

/**
 * Provides Strava configuration values.
 * Checks the app_config DB table first; falls back to StravaProperties (env vars).
 */
@Component
@RequiredArgsConstructor
public class StravaConfigProvider implements StravaConfigPort {

    private static final String KEY_CLIENT_ID = "strava.client_id";
    private static final String KEY_CLIENT_SECRET = "strava.client_secret";
    private static final String KEY_WEBHOOK_TOKEN = "strava.webhook_verify_token";
    private static final String KEY_REDIRECT_URI = "strava.redirect_uri";
    private static final int MAX_REDIRECT_URI_LENGTH = 500;

    private final StravaProperties stravaProperties;
    private final AppConfigStore store;

    public String clientId() {
        return dbValueOrDefault(KEY_CLIENT_ID, stravaProperties.clientId());
    }

    public String clientSecret() {
        return dbValueOrDefault(KEY_CLIENT_SECRET, stravaProperties.clientSecret());
    }

    public String webhookVerifyToken() {
        return dbValueOrDefault(KEY_WEBHOOK_TOKEN, stravaProperties.webhookVerifyToken());
    }

    public String redirectUri() {
        return dbValueOrDefault(KEY_REDIRECT_URI, stravaProperties.redirectUri());
    }

    public String authorizationUrl() {
        return "https://www.strava.com/oauth/authorize"
                + "?client_id=" + clientId()
                + "&redirect_uri=" + URLEncoder.encode(redirectUri(), StandardCharsets.UTF_8)
                + "&response_type=code"
                + "&scope=read,activity:read_all,profile:read_all";
    }

    public String tokenUrl() {
        return stravaProperties.tokenUrl();
    }

    public String apiBaseUrl() {
        return stravaProperties.apiBaseUrl();
    }

    /**
     * Returns current config with masked secrets and source indicators.
     */
    @Override
    public StravaConfigDto getCurrentConfig() {
        String clientIdVal = store.find(KEY_CLIENT_ID).orElse(null);

        boolean clientIdFromDb = clientIdVal != null;
        boolean clientSecretFromDb = store.find(KEY_CLIENT_SECRET).isPresent();
        boolean webhookTokenFromDb = store.find(KEY_WEBHOOK_TOKEN).isPresent();
        String redirectUriVal = store.find(KEY_REDIRECT_URI).orElse(null);

        String effectiveClientId = clientIdFromDb ? clientIdVal : stravaProperties.clientId();
        boolean hasClientSecret = clientSecretFromDb
                || stravaProperties.clientSecret() != null && !stravaProperties.clientSecret().isBlank();
        boolean hasWebhookToken = webhookTokenFromDb
                || stravaProperties.webhookVerifyToken() != null && !stravaProperties.webhookVerifyToken().isBlank();

        return new StravaConfigDto(
                effectiveClientId != null ? effectiveClientId : "",
                clientIdFromDb ? "db" : "env",
                hasClientSecret,
                clientSecretFromDb ? "db" : "env",
                hasWebhookToken,
                webhookTokenFromDb ? "db" : "env",
                redirectUriVal != null ? redirectUriVal : stravaProperties.redirectUri(),
                redirectUriVal != null ? "db" : "env"
        );
    }

    @Transactional
    @Override
    public void saveConfig(String clientId, String clientSecret, String webhookToken, String redirectUri) {
        String uri = redirectUri == null ? null : redirectUri.trim();
        if (uri != null && !uri.isEmpty()) validateRedirectUri(uri);
        if (clientId != null) {
            store.save(KEY_CLIENT_ID, clientId);
        }
        if (clientSecret != null && !clientSecret.isBlank()) {
            store.saveSecret(KEY_CLIENT_SECRET, clientSecret);
        }
        if (webhookToken != null && !webhookToken.isBlank()) {
            store.saveSecret(KEY_WEBHOOK_TOKEN, webhookToken);
        }
        if (uri != null) {
            if (uri.isEmpty()) {
                store.delete(KEY_REDIRECT_URI);
            } else {
                store.save(KEY_REDIRECT_URI, uri);
            }
        }
    }

    private static void validateRedirectUri(String uri) {
        boolean valid = uri.length() <= MAX_REDIRECT_URI_LENGTH;
        if (valid) {
            try {
                URI parsed = URI.create(uri);
                valid = parsed.isAbsolute() && parsed.getHost() != null
                        && ("http".equals(parsed.getScheme()) || "https".equals(parsed.getScheme()));
            } catch (IllegalArgumentException e) {
                valid = false;
            }
        }
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid redirect URI");
        }
    }

    @Transactional
    @Override
    public void clearConfig() {
        store.delete(KEY_CLIENT_ID);
        store.delete(KEY_CLIENT_SECRET);
        store.delete(KEY_WEBHOOK_TOKEN);
        store.delete(KEY_REDIRECT_URI);
    }

    private String dbValueOrDefault(String key, String defaultValue) {
        return store.find(key).orElse(defaultValue);
    }
}
