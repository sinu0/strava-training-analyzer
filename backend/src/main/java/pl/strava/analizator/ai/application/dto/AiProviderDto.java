package pl.strava.analizator.ai.application.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** The saved AI provider. The key itself is never returned, only whether there is one. */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiProviderDto {
    /** OpenAI-compatible base URL, e.g. "https://api.anthropic.com/v1"; null when nothing is saved. */
    private String baseUrl;
    private String model;
    private boolean apiKeySaved;
    /** Whether the app sends training numbers to this provider and shows the texts. */
    private boolean textsEnabled;
}
