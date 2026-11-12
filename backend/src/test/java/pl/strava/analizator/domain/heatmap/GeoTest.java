package pl.strava.analizator.domain.heatmap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

class GeoTest {

    @Test
    void pointBesideASegmentIsItsPerpendicularDistance() {
        // segment along the 50° parallel; point 0.0002° north of its middle ≈ 22.2 m
        assertThat(Geo.pointToSegmentMeters(50.0002, 20.005, 50.0, 20.0, 50.0, 20.01)).isCloseTo(22.2, within(0.3));
    }

    @Test
    void pointBeyondAnEndIsTheDistanceToThatEnd() {
        double expected = Geo.distanceMeters(50.0, 20.011, 50.0, 20.01);
        assertThat(Geo.pointToSegmentMeters(50.0, 20.011, 50.0, 20.0, 50.0, 20.01)).isCloseTo(expected, within(0.5));
    }

    @Test
    void degenerateSegmentIsAPoint() {
        double expected = Geo.distanceMeters(50.001, 20.0, 50.0, 20.0);
        assertThat(Geo.pointToSegmentMeters(50.001, 20.0, 50.0, 20.0, 50.0, 20.0)).isCloseTo(expected, within(0.5));
    }
}
