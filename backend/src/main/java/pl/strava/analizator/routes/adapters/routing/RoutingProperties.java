package pl.strava.analizator.routes.adapters.routing;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import lombok.Getter;
import lombok.Setter;

@Component
@ConfigurationProperties(prefix = "routing")
@Getter
@Setter
public class RoutingProperties {

    /** Engines tried in order; the first that answers wins. */
    private List<String> engines = List.of("valhalla");
    private Valhalla valhalla = new Valhalla();
    private Brouter brouter = new Brouter();

    @Getter
    @Setter
    public static class Valhalla {
        private String baseUrl = "http://valhalla:8002";
        private Duration timeout = Duration.ofSeconds(10);
    }

    @Getter
    @Setter
    public static class Brouter {
        private String baseUrl = "https://brouter.de/brouter";
        private int alternativeCandidates = 3;
    }
}
