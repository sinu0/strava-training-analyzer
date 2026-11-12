package pl.strava.analizator.infrastructure.routing;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import lombok.Getter;
import lombok.Setter;

/** Valhalla map matching ({@code MAP_MATCHING_ENABLED}, {@code MAP_MATCHING_BASE_URL}); off → heatmap uses raw GPS. */
@Component
@ConfigurationProperties(prefix = "map-matching")
@Getter
@Setter
public class MapMatchingProperties {

    private boolean enabled = false;
    private String baseUrl = "http://valhalla:8002";
    private Duration timeout = Duration.ofSeconds(30);
    /** Valhalla {@code trace_options}: candidate search radius and GPS accuracy (m), densification step (m). */
    private int searchRadius = 25;
    private int gpsAccuracy = 5;
    private int interpolationDistance = 10;
    /** Per-request chunk limits, safely under Valhalla's max_shape 16 000 and 200 km trace length. */
    private int maxChunkPoints = 10_000;
    private double maxChunkKm = 150;
}
