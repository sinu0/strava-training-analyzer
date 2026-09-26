package pl.strava.analizator.infrastructure.ml;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import lombok.Getter;
import lombok.Setter;

/** ML sidecar settings ({@code ML_ENABLED}, {@code ML_BASE_URL}); the app works fully with it disabled. */
@Component
@ConfigurationProperties(prefix = "ml")
@Getter
@Setter
public class MlProperties {

    private boolean enabled = false;
    private String baseUrl = "http://localhost:8000";
    private Duration timeout = Duration.ofMinutes(15);
    /** Months with fewer earlier training rows than this stay unscored. */
    private int minTrainRows = 1500;
}
