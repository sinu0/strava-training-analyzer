package pl.strava.analizator.ai.application.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiProviderUpdateDto {
    private String baseUrl;
    private String model;
    /** Blank = keep the saved key; a changed address drops it, so a key never goes to another provider. */
    private String apiKey;
}
