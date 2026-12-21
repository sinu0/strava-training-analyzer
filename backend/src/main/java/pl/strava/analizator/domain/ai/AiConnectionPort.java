package pl.strava.analizator.domain.ai;

public interface AiConnectionPort {

    /** Proves address, key and model together; sends no training data. */
    AiConnectionCheck check(AiProviderConfig config);
}
