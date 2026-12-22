package pl.strava.analizator.ai.application.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import pl.strava.analizator.ai.domain.AiConnectionCheck;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class AiConnectionCheckDto {
    private AiConnectionCheck.Status status;
    /** The provider's own explanation (its language), or null. */
    private String message;
}
