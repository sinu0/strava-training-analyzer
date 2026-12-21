package pl.strava.analizator.domain.port;

import java.util.Optional;

import pl.strava.analizator.domain.ai.AiProviderConfig;

public interface AiProviderConfigRepository {
    Optional<AiProviderConfig> find();
    void save(AiProviderConfig config);
    void delete();
}
