package pl.strava.analizator.ai.domain.port;

import java.util.Optional;

import pl.strava.analizator.ai.domain.AiProviderConfig;

public interface AiProviderConfigRepository {
    Optional<AiProviderConfig> find();
    void save(AiProviderConfig config);
    void delete();
}
