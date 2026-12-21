package pl.strava.analizator.routes.domain;

import java.math.BigDecimal;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder(toBuilder = true)
@AllArgsConstructor
public class RoutePreview {
    /** Notice codes (contract with the frontend, which translates them). */
    public static final String NOTICE_ENGINE_FALLBACK = "ENGINE_FALLBACK";
    public static final String NOTICE_STRAIGHT_LINE = "STRAIGHT_LINE";
    public static final String NOTICE_UNPAVED_SECTIONS = "UNPAVED_SECTIONS";

    private List<double[]> polyline;
    private BigDecimal distanceM;
    private BigDecimal elevationGainM;
    private Integer estimatedTimeSec;
    private Integer estimatedTss;
    private String provider;
    private String profile;
    private BigDecimal pavedDistanceM;
    private BigDecimal unpavedDistanceM;
    private BigDecimal cyclewayDistanceM;
    private BigDecimal quietDistanceM;
    /** Distance on trunk/primary roads (national roads with heavy traffic); null when the engine cannot tell. */
    private BigDecimal busyRoadDistanceM;
    /** Distance on signed cycle routes (OSM route relations: EuroVelo, national, regional, local); null = unknown. */
    private BigDecimal cycleRouteDistanceM;
    /** Distance on roads the athlete has ridden (personal heatmap); set by the routing chain. */
    private BigDecimal familiarDistanceM;
    private List<String> notices;
}
