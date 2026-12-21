package pl.strava.analizator.routes.domain;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

import lombok.Builder;
import lombok.Getter;
import lombok.extern.jackson.Jacksonized;

@Getter
@Builder(toBuilder = true)
@Jacksonized
public class RoutePlanningPreferences {

    private final TrafficPreference trafficPreference;
    private final SurfacePreference surfacePreference;
    private final DistancePreference distancePreference;
    private final ClimbPreference climbPreference;
    private final RoutePreferenceStrength familiarRoadsPreference;
    private final RoutePreferenceStrength cycleRoutePreference;

    /** Defaults live here, so an unset field and an explicit JSON {@code null} both get them (no NPE in switches). */
    public RoutePlanningPreferences(TrafficPreference trafficPreference, SurfacePreference surfacePreference,
                                    DistancePreference distancePreference, ClimbPreference climbPreference,
                                    RoutePreferenceStrength familiarRoadsPreference,
                                    RoutePreferenceStrength cycleRoutePreference) {
        this.trafficPreference = trafficPreference == null ? TrafficPreference.QUIETER : trafficPreference;
        this.surfacePreference = surfacePreference == null ? SurfacePreference.ASPHALT : surfacePreference;
        this.distancePreference = distancePreference == null ? DistancePreference.BALANCED : distancePreference;
        this.climbPreference = climbPreference == null ? ClimbPreference.BALANCED : climbPreference;
        this.familiarRoadsPreference = familiarRoadsPreference == null
                ? RoutePreferenceStrength.PREFER : familiarRoadsPreference;
        this.cycleRoutePreference = cycleRoutePreference == null ? RoutePreferenceStrength.PREFER : cycleRoutePreference;
    }

    public static RoutePlanningPreferences defaults() {
        return RoutePlanningPreferences.builder().build();
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> enumType, String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        String normalized = value.trim()
                .replace('-', '_')
                .replace(' ', '_')
                .toUpperCase(Locale.ROOT);
        return Enum.valueOf(enumType, normalized);
    }

    public enum TrafficPreference {
        QUIETER,
        BALANCED,
        DIRECT;

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public static TrafficPreference fromJson(String value) {
            return parseEnum(TrafficPreference.class, value);
        }

        @JsonValue
        public String toJson() {
            return name().toLowerCase(Locale.ROOT);
        }
    }

    public enum SurfacePreference {
        ASPHALT,
        BALANCED,
        GRAVEL;

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public static SurfacePreference fromJson(String value) {
            return parseEnum(SurfacePreference.class, value);
        }

        @JsonValue
        public String toJson() {
            return name().toLowerCase(Locale.ROOT);
        }
    }

    public enum DistancePreference {
        SHORTEST,
        BALANCED,
        LONGER;

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public static DistancePreference fromJson(String value) {
            return parseEnum(DistancePreference.class, value);
        }

        @JsonValue
        public String toJson() {
            return name().toLowerCase(Locale.ROOT);
        }
    }

    public enum ClimbPreference {
        FLATTER,
        BALANCED,
        HILLIER;

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public static ClimbPreference fromJson(String value) {
            return parseEnum(ClimbPreference.class, value);
        }

        @JsonValue
        public String toJson() {
            return name().toLowerCase(Locale.ROOT);
        }
    }

    /** How strongly a route bonus (own roads, cycle routes) pulls the candidate choice. */
    public enum RoutePreferenceStrength {
        OFF,
        PREFER,
        STRONG;

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public static RoutePreferenceStrength fromJson(String value) {
            return parseEnum(RoutePreferenceStrength.class, value);
        }

        @JsonValue
        public String toJson() {
            return name().toLowerCase(Locale.ROOT);
        }
    }
}
