package pl.strava.analizator.domain.port;

import java.util.List;
import java.util.Optional;

import pl.strava.analizator.domain.heatmap.GeoPoint;
import pl.strava.analizator.domain.heatmap.MatchProfile;
import pl.strava.analizator.domain.heatmap.MatchedTrace;

/** Snaps a GPS trace to the road network (HMM map matching). */
public interface MapMatcher {

    boolean isEnabled();

    /**
     * @return the match, or empty when the engine definitively cannot match this trace (final — store raw)
     * @throws MapMatcherUnavailableException on a transient failure (connection, timeout, 5xx) — abort the pass
     */
    Optional<MatchedTrace> match(List<GeoPoint> trace, MatchProfile profile);

    class MapMatcherUnavailableException extends RuntimeException {
        public MapMatcherUnavailableException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
