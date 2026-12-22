package pl.strava.analizator.ai.domain;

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
    /** The athlete's consent to send training numbers to this address and show the texts written from them. */
    private final boolean textsEnabled;

    public boolean hasApiKey() {
        return apiKey != null;
    }

    public AiProviderConfig withTextsEnabled(boolean enabled) {
        return new AiProviderConfig(baseUrl, model, apiKey, enabled);
    }
}
