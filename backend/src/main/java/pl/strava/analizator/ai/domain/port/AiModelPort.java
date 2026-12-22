package pl.strava.analizator.ai.domain.port;

import pl.strava.analizator.ai.domain.AiAnswer;
import pl.strava.analizator.ai.domain.AiConnectionCheck;
import pl.strava.analizator.ai.domain.AiProviderConfig;

public interface AiModelPort {

    /** Proves address, key and model together; sends no training data. */
    AiConnectionCheck check(AiProviderConfig config);

    /** @throws pl.strava.analizator.ai.domain.AiTextUnavailableException when there is no complete answer */
    AiAnswer ask(AiProviderConfig config, String instructions, String facts);
}
