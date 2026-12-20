package pl.strava.analizator.domain.model;

import java.util.Locale;
import java.util.Set;

/**
 * The one place that classifies {@code Activity.sportType}. Stored values are the normalised ones written by
 * the importers ({@code cycling}, {@code virtual_ride}, {@code running}, ...); raw Strava names
 * ({@code Ride}, {@code VirtualRide}, {@code GravelRide}...) are accepted too, case-insensitively.
 */
public final class SportTypes {

    private static final Set<String> OUTDOOR_CYCLING = Set.of("cycling", "ride", "mountainbikeride", "gravelride",
            "ebikeride", "emountainbikeride", "velomobile", "handcycle");
    private static final Set<String> VIRTUAL_CYCLING = Set.of("virtual_ride", "virtualride");

    private SportTypes() {
    }

    /** Any bike ride, outdoor or virtual. */
    public static boolean isCycling(String sportType) {
        return isOutdoorCycling(sportType) || isVirtualCycling(sportType);
    }

    /** A bike ride on the road (not Zwift-like virtual rides). */
    public static boolean isOutdoorCycling(String sportType) {
        return OUTDOOR_CYCLING.contains(key(sportType));
    }

    public static boolean isVirtualCycling(String sportType) {
        return VIRTUAL_CYCLING.contains(key(sportType));
    }

    private static String key(String sportType) {
        return sportType == null ? "" : sportType.toLowerCase(Locale.ROOT);
    }
}
