package pl.strava.analizator.domain.heatmap;

import pl.strava.analizator.domain.geo.GeoPoint;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class TrackCleanerTest {

    // synthetic origin; 1e-5° lat ≈ 1.11 m
    private static final double LAT = 10.0;
    private static final double LNG = 20.0;

    @Test
    void dropsZeroAndInvalidPoints() {
        List<GeoPoint> raw = List.of(
                new GeoPoint(0, 0), north(0), new GeoPoint(Double.NaN, LNG), north(20),
                new GeoPoint(95, LNG), new GeoPoint(0, 0), north(40));

        assertThat(TrackCleaner.clean(raw)).containsExactly(List.of(north(0), north(20), north(40)));
    }

    @Test
    void splitsAtGpsJumpInsteadOfBridging() {
        List<GeoPoint> raw = List.of(north(0), north(20), north(40), north(5000), north(5020));

        assertThat(TrackCleaner.clean(raw)).containsExactly(
                List.of(north(0), north(20), north(40)),
                List.of(north(5000), north(5020)));
    }

    @Test
    void thinsToTenMetresKeepingFirstAndLast() {
        List<GeoPoint> raw = new ArrayList<>();
        for (int m = 0; m <= 33; m += 3) {
            raw.add(north(m)); // 0, 3, … 33 m
        }

        List<List<GeoPoint>> pieces = TrackCleaner.clean(raw);

        assertThat(pieces).hasSize(1);
        List<GeoPoint> piece = pieces.getFirst();
        assertThat(piece.getFirst()).isEqualTo(north(0));
        assertThat(piece.getLast()).isEqualTo(north(33));
        assertThat(piece).containsExactly(north(0), north(12), north(24), north(33));
    }

    @Test
    void dropsPiecesThatCannotFormASegment() {
        List<GeoPoint> raw = List.of(north(0), north(5000), north(10000));

        assertThat(TrackCleaner.clean(raw)).isEmpty();
        assertThat(TrackCleaner.clean(List.of())).isEmpty();
    }

    /** Point {@code metres} north of the origin. */
    private static GeoPoint north(double metres) {
        return new GeoPoint(LAT + metres / 111_195.0, LNG);
    }
}
