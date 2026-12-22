package pl.strava.analizator.ai.application;

import java.net.URI;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.application.dto.AiConnectionCheckDto;
import pl.strava.analizator.ai.application.dto.AiProviderDto;
import pl.strava.analizator.ai.application.dto.AiProviderUpdateDto;
import pl.strava.analizator.ai.domain.AiConnectionCheck;
import pl.strava.analizator.ai.domain.port.AiModelPort;
import pl.strava.analizator.ai.domain.AiProviderConfig;
import pl.strava.analizator.ai.domain.port.AiProviderConfigRepository;
import pl.strava.analizator.domain.i18n.Lang;

/** Address, model and key of the AI provider chosen in Settings. Nothing is sent before the texts are switched on. */
@Service
@RequiredArgsConstructor
public class AiProviderConfigService {

    private static final int MAX_LENGTH = 500;

    private final AiProviderConfigRepository repository;
    private final AiModelPort model;

    @Transactional(readOnly = true)
    public AiProviderDto get() {
        return toDto(repository.find());
    }

    @Transactional
    public AiProviderDto save(AiProviderUpdateDto request) {
        String baseUrl = baseUrl(request.getBaseUrl());
        String model = oneWord(request.getModel(), "model");
        String apiKey = isBlank(request.getApiKey()) ? savedFor(baseUrl).map(AiProviderConfig::getApiKey).orElse(null) : oneWord(request.getApiKey(), "API key");
        if (apiKey != null && !baseUrl.startsWith("https://")) {
            throw new IllegalArgumentException(Lang.of("Klucz API można wysłać tylko przez https.", "An API key may only be sent over https."));
        }
        // like the key, the consent to send training data belongs to one address
        boolean textsEnabled = savedFor(baseUrl).map(AiProviderConfig::isTextsEnabled).orElse(false);
        return store(new AiProviderConfig(baseUrl, model, apiKey, textsEnabled));
    }

    @Transactional
    public AiProviderDto enableTexts(boolean enabled) {
        return store(saved().withTextsEnabled(enabled));
    }

    @Transactional
    public void delete() {
        repository.delete();
    }

    /** Not transactional: a slow provider must not hold a database connection. */
    public AiConnectionCheckDto check() {
        AiConnectionCheck result = model.check(saved());
        return new AiConnectionCheckDto(result.status(), result.message());
    }

    private AiProviderDto store(AiProviderConfig config) {
        repository.save(config);
        return toDto(Optional.of(config));
    }

    private AiProviderConfig saved() {
        return repository.find().orElseThrow(() -> new IllegalStateException("No AI provider is saved"));
    }

    private Optional<AiProviderConfig> savedFor(String baseUrl) {
        return repository.find().filter(saved -> saved.getBaseUrl().equals(baseUrl));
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
        throw new IllegalArgumentException(Lang.of("Nieprawidłowy adres dostawcy AI.", "Invalid AI provider address."));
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
        return config.map(saved -> new AiProviderDto(saved.getBaseUrl(), saved.getModel(), saved.hasApiKey(), saved.isTextsEnabled()))
                .orElseGet(AiProviderDto::new);
    }
}
