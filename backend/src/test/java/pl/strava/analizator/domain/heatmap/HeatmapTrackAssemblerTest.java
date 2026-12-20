package pl.strava.analizator.domain.heatmap;

import pl.strava.analizator.domain.geo.GeoPoint;
import static org.assertj.core.api.Assertions.assertThat;
import static pl.strava.analizator.domain.heatmap.MatchedTrace.PointType.MATCHED;
import static pl.strava.analizator.domain.heatmap.MatchedTrace.PointType.UNMATCHED;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.heatmap.MatchedTrace.Edge;
import pl.strava.analizator.domain.heatmap.MatchedTrace.Point;

class HeatmapTrackAssemblerTest {

    // synthetic origin; the road runs east along y = 0, raw GPS 3 m north of it
    private static final double LAT = 10.0;
    private static final double LNG = 20.0;
    private static final double M_PER_DEG = 111_195.0;
    private static final double GPS_OFFSET_M = 3;

    @Test
    void cleanSingleLegBecomesOneMatchedPartEqualToShape() {
        List<GeoPoint> piece = raw(0, 20, 40, 60, 80, 100);
        List<GeoPoint> shape = List.of(road(2), road(40), road(80), road(98));
        MatchedTrace match = new MatchedTrace(shape, List.of(new Edge(0, 1), new Edge(1, 2), new Edge(2, 3)),
                points(0, 0, 1, 1, 2, 2));

        List<TrackPart> parts = assembleChecked(piece, match);

        assertThat(parts).containsExactly(new TrackPart(shape, true));
    }

    @Test
    void legBreakGivesTwoMatchedParts() {
        List<GeoPoint> piece = raw(0, 20, 40, 60, 80, 100);
        MatchedTrace match = new MatchedTrace(
                List.of(road(2), road(40), road(60), road(98)),
                List.of(new Edge(0, 1), new Edge(2, 3)), // 2 != 1 → break
                points(0, 0, 0, 1, 1, 1));

        List<TrackPart> parts = assembleChecked(piece, match);

        assertThat(parts).containsExactlyInAnyOrder(
                new TrackPart(List.of(road(2), road(40)), true),
                new TrackPart(List.of(road(60), road(98)), true));
    }

    @Test
    void farEdgeInTheMiddleIsReplacedByBridgingRawGps() {
        List<GeoPoint> piece = raw(0, 20, 40, 60, 80, 100, 120);
        MatchedTrace match = new MatchedTrace(
                List.of(road(0), road(40), offRoad(50, 60), road(60), road(120)), // spur 60 m off the trace
                List.of(new Edge(0, 1), new Edge(1, 3), new Edge(3, 4)),
                points(0, 0, 1, 2, 2, 2, 2));

        List<TrackPart> parts = assembleChecked(piece, match);

        assertThat(parts).containsExactlyInAnyOrder(
                new TrackPart(List.of(road(0), road(40)), true),
                new TrackPart(raw(20, 40, 60), false),
                new TrackPart(List.of(road(60), road(120)), true));
    }

    @Test
    void unmatchedRunsAtStartAndEndBecomeRawParts() {
        List<GeoPoint> piece = raw(0, 20, 40, 60, 80, 100);
        MatchedTrace match = new MatchedTrace(
                List.of(road(20), road(80)),
                List.of(new Edge(0, 1)),
                List.of(unmatched(), matched(0), matched(0), matched(0), matched(0), unmatched()));

        List<TrackPart> parts = assembleChecked(piece, match);

        assertThat(parts).containsExactlyInAnyOrder(
                new TrackPart(List.of(road(20), road(80)), true),
                new TrackPart(raw(0, 20), false),
                new TrackPart(raw(80, 100), false));
    }

    @Test
    void allUnmatchedGivesOneRawPart() {
        List<GeoPoint> piece = raw(0, 20, 40);
        MatchedTrace match = new MatchedTrace(List.of(), List.of(), List.of(unmatched(), unmatched(), unmatched()));

        assertThat(assembleChecked(piece, match)).containsExactly(new TrackPart(piece, false));
    }

    @Test
    void routedGuessAcrossLongRawSegmentIsRejected() {
        // 250 m GPS hole between 40 and 290; the matcher routes a guess 20 m off the straight line
        List<GeoPoint> piece = raw(0, 20, 40, 290, 310, 330);
        MatchedTrace match = new MatchedTrace(
                List.of(road(0), road(40), offRoad(165, 20), road(290), road(330)),
                List.of(new Edge(0, 1), new Edge(1, 3), new Edge(3, 4)),
                points(0, 0, 1, 1, 2, 2));

        List<TrackPart> parts = assembleChecked(piece, match);

        assertThat(parts).containsExactlyInAnyOrder(
                new TrackPart(List.of(road(0), road(40)), true),
                new TrackPart(raw(20, 40, 290, 310), false),
                new TrackPart(List.of(road(290), road(330)), true));
    }

    @Test
    void shortGapAlongTheRoadIsEvidence() {
        // sparse recording: one 100 m step; the matched road stays near that chord
        List<GeoPoint> piece = raw(0, 20, 40, 140, 160);
        List<GeoPoint> shape = List.of(road(0), road(40), road(90), road(140), road(160));
        MatchedTrace match = new MatchedTrace(shape, List.of(new Edge(0, 1), new Edge(1, 3), new Edge(3, 4)),
                points(0, 0, 1, 1, 2));

        assertThat(assembleChecked(piece, match)).containsExactly(new TrackPart(shape, true));
    }

    @Test
    void rawWrapsWholePieceUnlessTooShort() {
        assertThat(HeatmapTrackAssembler.raw(raw(0, 20))).containsExactly(new TrackPart(raw(0, 20), false));
        assertThat(HeatmapTrackAssembler.raw(raw(0))).isEmpty();
    }

    @Test
    void profileForMapsSportTypes() {
        for (String bike : List.of("Ride", "MountainBikeRide", "GravelRide", "EBikeRide", "EMountainBikeRide",
                "Velomobile", "Handcycle")) {
            assertThat(HeatmapTrackAssembler.profileFor(bike)).as(bike).contains(MatchProfile.BICYCLE);
        }
        for (String foot : List.of("Run", "TrailRun", "Walk", "Hike")) {
            assertThat(HeatmapTrackAssembler.profileFor(foot)).as(foot).contains(MatchProfile.PEDESTRIAN);
        }
        assertThat(HeatmapTrackAssembler.profileFor("Swim")).isEmpty();
        assertThat(HeatmapTrackAssembler.profileFor(null)).isEmpty();
    }

    // --- helpers ---

    /** Assembles and checks the ownership invariant. */
    private static List<TrackPart> assembleChecked(List<GeoPoint> piece, MatchedTrace match) {
        List<TrackPart> parts = HeatmapTrackAssembler.assemble(piece, match);
        assertThat(parts).allSatisfy(part -> assertThat(part.points()).hasSizeGreaterThanOrEqualTo(2));
        assertOwnership(piece, match, parts);
        return parts;
    }

    /**
     * Every raw point is owned by exactly one part: covered by a drawn matched edge, or inside exactly one raw part
     * (a covered point may only appear as a raw part's 1-point connecting extension).
     */
    private static void assertOwnership(List<GeoPoint> piece, MatchedTrace match, List<TrackPart> parts) {
        List<int[]> rawRanges = new ArrayList<>();
        for (TrackPart part : parts) {
            if (!part.matched()) {
                int start = Collections.indexOfSubList(piece, part.points());
                assertThat(start).as("raw part is a slice of the piece").isNotNegative();
                rawRanges.add(new int[] {start, start + part.points().size() - 1});
            }
        }
        for (int j = 0; j < piece.size(); j++) {
            int index = j;
            List<int[]> owners = rawRanges.stream().filter(r -> r[0] <= index && index <= r[1]).toList();
            if (isCovered(match, parts, j)) {
                assertThat(owners).as("covered point %d only as a raw extension", j)
                        .allSatisfy(r -> assertThat(index == r[0] || index == r[1]).isTrue());
            } else {
                assertThat(owners).as("uncovered point %d in exactly one raw part", j).hasSize(1);
            }
        }
    }

    private static boolean isCovered(MatchedTrace match, List<TrackPart> parts, int j) {
        Point point = match.points().get(j);
        if (point.type() == UNMATCHED || point.edgeIndex() < 0) {
            return false;
        }
        Edge edge = match.edges().get(point.edgeIndex());
        List<GeoPoint> edgeShape = match.shape().subList(edge.beginShapeIndex(), edge.endShapeIndex() + 1);
        return parts.stream().anyMatch(p -> p.matched() && Collections.indexOfSubList(p.points(), edgeShape) >= 0);
    }

    private static List<Point> points(int... edgeIndices) {
        return IntStream.of(edgeIndices).mapToObj(HeatmapTrackAssemblerTest::matched).toList();
    }

    private static Point matched(int edgeIndex) {
        return new Point(MATCHED, edgeIndex, false, false);
    }

    private static Point unmatched() {
        return new Point(UNMATCHED, -1, false, false);
    }

    private static List<GeoPoint> raw(double... eastMetres) {
        return Arrays.stream(eastMetres).mapToObj(x -> offRoad(x, GPS_OFFSET_M)).toList();
    }

    private static GeoPoint road(double eastMetres) {
        return offRoad(eastMetres, 0);
    }

    private static GeoPoint offRoad(double eastMetres, double northMetres) {
        return new GeoPoint(LAT + northMetres / M_PER_DEG, LNG + eastMetres / (M_PER_DEG * Math.cos(Math.toRadians(LAT))));
    }
}
