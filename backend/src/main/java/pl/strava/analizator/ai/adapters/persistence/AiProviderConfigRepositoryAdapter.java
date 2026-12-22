package pl.strava.analizator.ai.adapters.persistence;

import java.util.Optional;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.domain.AiProviderConfig;
import pl.strava.analizator.ai.domain.port.AiProviderConfigRepository;
import pl.strava.analizator.infrastructure.config.AppConfigStore;

@Component
@RequiredArgsConstructor
public class AiProviderConfigRepositoryAdapter implements AiProviderConfigRepository {

    private static final String KEY_BASE_URL = "ai.provider.base_url";
    private static final String KEY_MODEL = "ai.provider.model";
    private static final String KEY_API_KEY = "ai.provider.api_key";
    private static final String KEY_TEXTS_ENABLED = "ai.texts.enabled";

    private final AppConfigStore store;

    @Override
    public Optional<AiProviderConfig> find() {
        return store.find(KEY_BASE_URL).map(baseUrl -> new AiProviderConfig(
                baseUrl, store.find(KEY_MODEL).orElse(null), store.find(KEY_API_KEY).orElse(null),
                store.find(KEY_TEXTS_ENABLED).map(Boolean::parseBoolean).orElse(false)));
    }

    @Override
    public void save(AiProviderConfig config) {
        store.save(KEY_BASE_URL, config.getBaseUrl());
        store.save(KEY_MODEL, config.getModel());
        store.save(KEY_TEXTS_ENABLED, Boolean.toString(config.isTextsEnabled()));
        if (config.hasApiKey()) {
            store.saveSecret(KEY_API_KEY, config.getApiKey());
        } else {
            store.delete(KEY_API_KEY);
        }
    }

    @Override
    public void delete() {
        store.delete(KEY_BASE_URL);
        store.delete(KEY_MODEL);
        store.delete(KEY_API_KEY);
        store.delete(KEY_TEXTS_ENABLED);
    }
}
