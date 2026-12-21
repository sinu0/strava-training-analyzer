package pl.strava.analizator.domain.ai;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** A hosted or local model behind an OpenAI-compatible API. No toString: the key must not reach a log. */
@Getter
@AllArgsConstructor
public class AiProviderConfig {
    private final String baseUrl;
    private final String model;
    /** Null when the provider needs no key (a local model). */
    private final String apiKey;

    public boolean hasApiKey() {
        return apiKey != null;
    }
}
