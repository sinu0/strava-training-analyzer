package pl.strava.analizator.application.ai;

import java.net.URI;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.AiConnectionCheckDto;
import pl.strava.analizator.application.dto.AiProviderDto;
import pl.strava.analizator.application.dto.AiProviderUpdateDto;
import pl.strava.analizator.domain.ai.AiConnectionCheck;
import pl.strava.analizator.domain.ai.AiConnectionPort;
import pl.strava.analizator.domain.ai.AiProviderConfig;
import pl.strava.analizator.domain.port.AiProviderConfigRepository;

/** Address, model and key of the AI provider chosen in Settings. Saving them starts no AI feature. */
@Service
@RequiredArgsConstructor
public class AiProviderConfigService {

    private static final int MAX_LENGTH = 500;

    private final AiProviderConfigRepository repository;
    private final AiConnectionPort connection;

    @Transactional(readOnly = true)
    public AiProviderDto get() {
        return toDto(repository.find());
    }

    @Transactional
    public AiProviderDto save(AiProviderUpdateDto request) {
        String baseUrl = baseUrl(request.getBaseUrl());
        String model = oneWord(request.getModel(), "model");
        String apiKey = isBlank(request.getApiKey()) ? savedKeyFor(baseUrl) : oneWord(request.getApiKey(), "API key");
        if (apiKey != null && !baseUrl.startsWith("https://")) {
            throw new IllegalArgumentException("An API key may only be sent over https");
        }
        AiProviderConfig config = new AiProviderConfig(baseUrl, model, apiKey);
        repository.save(config);
        return toDto(Optional.of(config));
    }

    @Transactional
    public void delete() {
        repository.delete();
    }

    /** Not transactional: a slow provider must not hold a database connection. */
    public AiConnectionCheckDto check() {
        AiProviderConfig config = repository.find()
                .orElseThrow(() -> new IllegalStateException("No AI provider is saved"));
        AiConnectionCheck result = connection.check(config);
        return new AiConnectionCheckDto(result.status(), result.message());
    }

    private String savedKeyFor(String baseUrl) {
        return repository.find()
                .filter(saved -> saved.getBaseUrl().equals(baseUrl))
                .map(AiProviderConfig::getApiKey)
                .orElse(null);
    }

    private static String baseUrl(String value) {
        String url = oneWord(value, "address").replaceAll("/+$", "");
        try {
            URI uri = URI.create(url);
            boolean http = "https".equals(uri.getScheme()) || "http".equals(uri.getScheme());
            if (http && uri.getHost() != null && uri.getUserInfo() == null && uri.getQuery() == null && uri.getFragment() == null) {
                return url;
            }
        } catch (IllegalArgumentException e) {
            // reported below, like every other wrong address
        }
        throw new IllegalArgumentException("Invalid AI provider address");
    }

    private static String oneWord(String value, String name) {
        String trimmed = isBlank(value) ? "" : value.trim();
        if (trimmed.length() > MAX_LENGTH || !trimmed.matches("[!-~]+")) {
            throw new IllegalArgumentException("Invalid AI provider " + name);
        }
        return trimmed;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static AiProviderDto toDto(Optional<AiProviderConfig> config) {
        return config.map(saved -> new AiProviderDto(saved.getBaseUrl(), saved.getModel(), saved.hasApiKey()))
                .orElseGet(AiProviderDto::new);
    }
}
