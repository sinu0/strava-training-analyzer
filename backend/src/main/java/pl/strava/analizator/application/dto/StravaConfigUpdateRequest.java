package pl.strava.analizator.application.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class StravaConfigUpdateRequest {
    private String clientId;
    private String clientSecret;
    private String webhookToken;
    private String redirectUri;
}
