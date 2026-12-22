package pl.strava.analizator.ai.domain.port;

import java.util.Optional;

import pl.strava.analizator.ai.domain.AiText;
import pl.strava.analizator.ai.domain.AiTextKind;

public interface AiTextRepository {

    Optional<AiText> find(AiTextKind kind, String subject);

    /** Replaces the earlier text about the same subject. */
    void save(AiText text);
}
