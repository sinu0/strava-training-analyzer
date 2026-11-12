package pl.strava.analizator.domain.heatmap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.util.ArrayList;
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
    void mergedSnapshotIsIndependent() {
        HeatmapTrack track = track(matched(A, B, C));
        aggregator.add(track);
        HeatmapAggregator snapshot = aggregator.mergedParallel();

        aggregator.remove(track.activityId());

        assertThat(snapshot.segmentCount()).isEqualTo(2);
        assertThat(snapshot.routeCount()).isEqualTo(1);
        assertThat(snapshot.segmentsIn(9.99, 19.99, 10.01, 20.01)).hasSize(2);
    }

    @Test
    void sidewalkTenMetresAwayMergesIntoTheMoreRiddenRoad() {
        aggregator.add(track(raw(A, B, C, D)));
        aggregator.add(track(raw(A, B, C, D)));
        aggregator.add(track(raw(east(A, 10), east(B, 10), east(C, 10), east(D, 10))));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(3);
        assertThat(merged.maxCount()).isEqualTo(3);
        assertThat(merged.segmentsIn(9.99, 19.99, 10.01, 20.01)).allSatisfy(s -> {
            assertThat(s.lng1()).isEqualTo(20.0);
            assertThat(s.count()).isEqualTo(3);
        });
        assertThat(merged.uniqueKm()).isCloseTo(aggregator.uniqueKm() / 2, within(0.001));
        assertThat(merged.routeCount()).isEqualTo(3);
    }

    @Test
    void rideOnBothRoadAndSidewalkCountsOnce() {
        UUID both = UUID.randomUUID();
        aggregator.add(new HeatmapTrack(both, List.of(raw(A, B), raw(east(A, 8), east(B, 8))), 1));
        aggregator.add(track(raw(A, B)));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(1);
        assertThat(merged.maxCount()).isEqualTo(2);
    }

    @Test
    void parallelStreetSixtyMetresAwayStaysSeparate() {
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(east(A, 60), east(B, 60), east(C, 60))));

        assertThat(aggregator.mergedParallel().segmentCount()).isEqualTo(4);
    }

    @Test
    void secondCarriagewayThirtyMetresAwayMerges() {
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(east(C, 30), east(B, 30), east(A, 30))));

        assertThat(aggregator.mergedParallel().segmentCount()).isEqualTo(2);
    }

    @Test
    void hopFromSidewalkToRoadLeavesNoStubButSideStreetStaysAttached() {
        GeoPoint side1 = east(B, -15);
        GeoPoint side2 = east(B, -120);
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(east(A, 10), east(B, 10), B))); // sidewalk, then hop onto the road at B
        aggregator.add(track(raw(B, side1, side2)));              // side street from the junction at B

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(2 + 2); // road + both side-street pieces; hop B'–B collapsed
    }

    @Test
    void crossingStreetIsNotMerged() {
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(east(B, -150), B, east(B, 150))));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(4);
    }

    @Test
    void sidewalkPartBeyondTheRoadIsKept() {
        GeoPoint e = new GeoPoint(10.004, 20.000);
        GeoPoint f = new GeoPoint(10.005, 20.000);
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(A, B, C)));
        aggregator.add(track(raw(east(A, 10), east(B, 10), east(C, 10), east(D, 10), east(e, 10), east(f, 10))));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(2 + 3); // road + sidewalk from C (its C' pulled onto the road)
        assertThat(merged.maxCount()).isEqualTo(3);
    }

    @Test
    void consecutiveShortPiecesOfOneRoadAreAllKept() {
        GeoPoint[] road = new GeoPoint[30];
        for (int i = 0; i < road.length; i++) {
            road[i] = new GeoPoint(10.0 + i * 0.00005, 20.0); // ~5.5 m pieces
        }
        aggregator.add(track(raw(road)));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(29);
        assertThat(merged.uniqueKm()).isCloseTo(aggregator.uniqueKm(), within(1e-9));
    }

    @Test
    void lineSwitchingBetweenRoadAndSidewalkIsBridged() {
        GeoPoint e = new GeoPoint(10.004, 20.000);
        // road wins on A–C, sidewalk wins on C–E: two kept lines 10 m apart, no shared vertex
        for (int i = 0; i < 3; i++) {
            aggregator.add(track(raw(A, B, C)));
            aggregator.add(track(raw(east(C, 10), east(D, 10), east(e, 10))));
        }
        aggregator.add(track(raw(C, D, e)));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(4); // A–B, B–C' (road end pulled onto the sidewalk), C'–D', D'–E'
        assertThat(merged.segmentsIn(10.0019, 19.9999, 10.0021, 20.0002))
                .anySatisfy(s -> assertThat(Math.abs(s.lng1() - s.lng2())).isGreaterThan(5e-5));
    }

    @Test
    void cyclewayJoiningTheRoadStaysConnected() {
        GeoPoint far = east(A, 200);
        aggregator.add(track(raw(A, B, C, D)));
        aggregator.add(track(raw(A, B, C, D)));
        // cycleway comes from the east, runs 12 m beside the road from B' to D' and ends there
        aggregator.add(track(raw(far, east(B, 12), east(C, 12), east(D, 12))));

        HeatmapAggregator merged = aggregator.mergedParallel();

        HeatmapSegmentView approach = merged.segmentsIn(9.999, 20.0005, 10.0015, 20.003).stream()
                .filter(s -> s.lng1() > 20.001 || s.lng2() > 20.001).findFirst().orElseThrow();
        double joinLng = approach.lng1() > 20.001 ? approach.lng2() : approach.lng1();
        assertThat(joinLng).isCloseTo(20.0, within(1e-6)); // pulled onto the road, no gap
    }

    @Test
    void routeBreakGapIsBridged() {
        GeoPoint resume = new GeoPoint(10.00115, 20.000); // ~17 m past B
        aggregator.add(track(raw(A, B)));
        aggregator.add(track(raw(resume, D)));

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.segmentCount()).isEqualTo(3);
        assertThat(merged.segmentsIn(10.00105, 19.9999, 10.0011, 20.0001)).isNotEmpty();
    }

    @Test
    void farLooseEndsAreNotBridged() {
        aggregator.add(track(raw(A, B)));
        aggregator.add(track(raw(east(C, 60), east(D, 60))));

        assertThat(aggregator.mergedParallel().segmentCount()).isEqualTo(2);
    }

    @Test
    void hairpinArmsAreNotMergedIntoEachOther() {
        // up 100 m, a tight 20 m wide U-turn of small steps, back down 100 m — one road, both arms must stay
        List<GeoPoint> road = new ArrayList<>();
        for (int i = 0; i <= 10; i++) {
            road.add(new GeoPoint(10.0 + i * 0.0001, 20.0));
        }
        GeoPoint top = road.get(road.size() - 1);
        for (int k = 1; k < 12; k++) {
            double a = Math.PI * k / 12;
            double metres = 10 - 10 * Math.cos(a);
            road.add(new GeoPoint(top.lat() + Math.sin(a) * 10 / 111_195, east(top, metres).lng()));
        }
        for (int i = 10; i >= 0; i--) {
            road.add(east(new GeoPoint(10.0 + i * 0.0001, 20.0), 20));
        }
        aggregator.add(track(raw(road.toArray(GeoPoint[]::new))));
        aggregator.add(track(raw(road.subList(0, 8).toArray(GeoPoint[]::new)))); // one arm ridden more

        HeatmapAggregator merged = aggregator.mergedParallel();

        assertThat(merged.uniqueKm()).isCloseTo(aggregator.uniqueKm(), within(0.001));
    }

    /** {@code metres} east of {@code p} (negative = west). */
    private static GeoPoint east(GeoPoint p, double metres) {
        return new GeoPoint(p.lat(), p.lng() + metres / (111_195 * Math.cos(Math.toRadians(p.lat()))));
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
