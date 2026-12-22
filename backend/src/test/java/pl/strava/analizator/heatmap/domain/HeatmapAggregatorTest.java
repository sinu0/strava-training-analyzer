package pl.strava.analizator.heatmap.domain;

import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.geo.GeoPoint;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class HeatmapAggregatorTest {

    // synthetic OSM-like vertices on a straight north-going road, ~111 m apart
    private static final GeoPoint A = new GeoPoint(10.000, 20.000);
    private static final GeoPoint B = new GeoPoint(10.001, 20.000);
    private static final GeoPoint C = new GeoPoint(10.002, 20.000);
    private static final GeoPoint D = new GeoPoint(10.003, 20.000);

    private final HeatmapAggregator aggregator = new HeatmapAggregator();

    @Test
    void sameRoadByTwoRidesCountsTwo() {
        aggregator.add(track(matched(A, B, C)));
        aggregator.add(track(matched(C, B, A))); // opposite direction, same road

        assertThat(aggregator.segmentCount()).isEqualTo(2);
        assertThat(aggregator.maxCount()).isEqualTo(2);
        assertThat(aggregator.routeCount()).isEqualTo(2);
    }

    @Test
    void boundsShowTheAreaRiddenMostNotAFarTrip() {
        aggregator.add(track(raw(A, B, C, D)));
        aggregator.add(track(raw(A, B, C, D)));
        aggregator.add(track(raw(new GeoPoint(14.000, 25.000), new GeoPoint(14.004, 25.000)))); // longer, but once

        assertThat(aggregator.bounds()).isEqualTo(new HeatmapAggregator.Bounds(10.000, 20.000, 10.003, 20.000));
    }

    @Test
    void sameRideThroughSegmentTwiceCountsOnce() {
        aggregator.add(track(raw(A, B, C, B, A)));

        assertThat(aggregator.segmentCount()).isEqualTo(2);
        assertThat(aggregator.maxCount()).isEqualTo(1);
    }

    @Test
    void partialEndsFromDifferentStartPointsOnSameEdgeMerge() {
        // both rides start mid-edge A–B (different points) and continue over B–C
        GeoPoint startNearA = new GeoPoint(10.0002, 20.000);
        GeoPoint startMidway = new GeoPoint(10.0006, 20.000);
        aggregator.add(track(matched(startMidway, B, C)));
        aggregator.add(track(matched(startNearA, B, C))); // longer partial replaces the geometry

        assertThat(aggregator.segmentCount()).isEqualTo(2);
        assertThat(aggregator.maxCount()).isEqualTo(2);
        HeatmapSegmentView partial = aggregator.segmentsIn(10.0001, 19.999, 10.0003, 20.001).getFirst();
        assertThat(partial.count()).isEqualTo(2);
        // geometry = the longest partial seen
        assertThat(List.of(partial.lat1(), partial.lat2())).containsExactlyInAnyOrder(10.0002, 10.001);
    }

    @Test
    void partialEndOfOneRideMergesWithPartialStartOfAnother() {
        GeoPoint home = new GeoPoint(10.0004, 20.000);
        aggregator.add(track(matched(home, B, C)));
        aggregator.add(track(matched(C, B, new GeoPoint(10.0005, 20.000))));

        assertThat(aggregator.segmentCount()).isEqualTo(2);
        assertThat(aggregator.maxCount()).isEqualTo(2);
    }

    @Test
    void removeDecrementsAndDropsZeroCountSegments() {
        HeatmapTrack first = track(matched(A, B, C));
        HeatmapTrack second = track(matched(B, C, D));
        aggregator.add(first);
        aggregator.add(second);

        aggregator.remove(second.activityId());

        assertThat(aggregator.segmentCount()).isEqualTo(2);
        assertThat(aggregator.maxCount()).isEqualTo(1);
        assertThat(aggregator.routeCount()).isEqualTo(1);
        assertThat(aggregator.bounds()).isEqualTo(new HeatmapAggregator.Bounds(10.000, 20.000, 10.002, 20.000));

        aggregator.remove(first.activityId());

        assertThat(aggregator.segmentCount()).isZero();
        assertThat(aggregator.maxCount()).isZero();
        assertThat(aggregator.routeCount()).isZero();
        assertThat(aggregator.bounds()).isNull();
        assertThat(aggregator.uniqueKm()).isZero();
    }

    @Test
    void addingSameActivityAgainReplacesIt() {
        UUID id = UUID.randomUUID();
        aggregator.add(new HeatmapTrack(id, List.of(raw(A, B)), null));
        aggregator.add(new HeatmapTrack(id, List.of(raw(C, D)), null));

        assertThat(aggregator.segmentCount()).isEqualTo(1);
        assertThat(aggregator.segmentsIn(10.0025, 19.9, 10.0026, 20.1)).hasSize(1);
        assertThat(aggregator.segmentsIn(10.0005, 19.9, 10.0006, 20.1)).isEmpty();
    }

    @Test
    void segmentsInReturnsSegmentCrossingTheBoxWithBothEndpointsOutside() {
        // one long segment, ~5.5 km west→east; query box in its middle, endpoints far outside
        aggregator.add(track(raw(new GeoPoint(10.0, 20.0), new GeoPoint(10.0, 20.05))));

        List<HeatmapSegmentView> hits = aggregator.segmentsIn(9.999, 20.02, 10.001, 20.021);

        assertThat(hits).hasSize(1);
        assertThat(hits.getFirst().count()).isEqualTo(1);
        assertThat(aggregator.segmentsIn(10.01, 20.02, 10.02, 20.021)).isEmpty();
    }

    @Test
    void segmentsInOverAWideAreaUsesTheSameResult() {
        aggregator.add(track(matched(A, B, C)));

        assertThat(aggregator.segmentsIn(-80, -170, 80, 170)).hasSize(2);
    }

    @Test
    void uniqueKmSumsSegmentLengths() {
        // 0.01° of latitude ≈ 1.112 km
        aggregator.add(track(raw(new GeoPoint(10.0, 20.0), new GeoPoint(10.01, 20.0))));
        aggregator.add(track(raw(new GeoPoint(10.0, 20.0), new GeoPoint(10.01, 20.0))));

        assertThat(aggregator.uniqueKm()).isCloseTo(1.112, within(0.002));
    }

    @Test
    void emptyTrackIsNotARoute() {
        aggregator.add(new HeatmapTrack(UUID.randomUUID(), List.of(), 1));

        assertThat(aggregator.routeCount()).isZero();
        assertThat(aggregator.bounds()).isNull();
    }

    @Test
    void copyIsIndependent() {
        HeatmapTrack track = track(matched(A, B, C));
        aggregator.add(track);
        HeatmapAggregator copy = aggregator.copy();

        aggregator.remove(track.activityId());

        assertThat(copy.segmentCount()).isEqualTo(2);
        assertThat(copy.routeCount()).isEqualTo(1);
        assertThat(copy.segmentsIn(9.99, 19.99, 10.01, 20.01)).hasSize(2);
    }

    @Test
    void familiarMetersCountsPolylineStepsNearRiddenSegments() {
        aggregator.add(track(matched(A, B, C))); // ~222 m ridden north of A
        // route: 0.0001° (≈ 7 m) east of A→C, then 0.001° further north beyond C (not ridden)
        List<double[]> route = List.of(
                new double[]{10.000, 20.0001}, new double[]{10.002, 20.0001}, new double[]{10.004, 20.0001});

        double familiar = aggregator.familiarMeters(route, 25);

        assertThat(familiar).isCloseTo(Geo.distanceMeters(10.000, 20.0001, 10.002, 20.0001), within(0.1));
    }

    @Test
    void familiarMetersIgnoresRoadsFurtherThanTheRadius() {
        aggregator.add(track(matched(A, B, C)));
        // parallel road 0.001° (≈ 110 m) east
        List<double[]> route = List.of(new double[]{10.000, 20.001}, new double[]{10.002, 20.001});

        assertThat(aggregator.familiarMeters(route, 25)).isZero();
    }

    @Test
    void familiarMetersOfAnEmptyAggregateIsZero() {
        assertThat(aggregator.familiarMeters(List.of(new double[]{10.0, 20.0}, new double[]{10.001, 20.0}), 25)).isZero();
    }

    private static HeatmapTrack track(TrackPart part) {
        return new HeatmapTrack(UUID.randomUUID(), List.of(part), 1);
    }

    private static TrackPart matched(GeoPoint... points) {
        return new TrackPart(List.of(points), true);
    }

    private static TrackPart raw(GeoPoint... points) {
        return new TrackPart(List.of(points), false);
    }
}
