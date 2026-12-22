package pl.strava.analizator.domain.model;

import java.util.HashSet;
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

    /** Filter value for every bike ride, indoor or outdoor (`sportType=rides` of the activity list). */
    public static final String RIDES = "rides";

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

    /** The lower-case stored types a filter value stands for: a group ({@link #RIDES}) or the one type itself. */
    public static Set<String> matching(String filter) {
        if (!RIDES.equals(key(filter))) return Set.of(key(filter));
        Set<String> rides = new HashSet<>(OUTDOOR_CYCLING);
        rides.addAll(VIRTUAL_CYCLING);
        return rides;
    }

    private static String key(String sportType) {
        return sportType == null ? "" : sportType.toLowerCase(Locale.ROOT);
    }
}
