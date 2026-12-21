package pl.strava.analizator.heatmap.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.heatmap.application.dto.ActivityHeatmapDto;
import pl.strava.analizator.domain.geo.GeoPoint;
import pl.strava.analizator.heatmap.domain.HeatmapTrack;
import pl.strava.analizator.heatmap.domain.HeatmapTrackAssembler;
import pl.strava.analizator.heatmap.domain.MatchProfile;
import pl.strava.analizator.heatmap.domain.MatchedTrace;
import pl.strava.analizator.heatmap.domain.HeatmapTrackSource;
import pl.strava.analizator.heatmap.domain.TrackPart;
import pl.strava.analizator.heatmap.domain.port.HeatmapTrackRepository;
import pl.strava.analizator.domain.port.MapMatcher;

class HeatmapServiceTest {

    private final FakeRepository repository = new FakeRepository();
    private final FakeMatcher matcher = new FakeMatcher();
    private final HeatmapService service = new HeatmapService(repository, matcher);

    @Test
    void firstRefreshLoadsCacheAndBuildsPendingInBatchesPublishingEachBatch() {
        UUID cached = UUID.randomUUID();
        repository.rows.put(cached, new HeatmapTrack(cached, List.of(new TrackPart(line(50.10, 19.90), false)), null));
        for (int i = 0; i < 60; i++) {
            repository.addActivity(source(UUID.randomUUID(), "Ride", null, 50.0 + i * 0.01));
        }
        long before = service.summary(false).version();

        service.refresh();

        ActivityHeatmapDto summary = service.summary(false);
        assertThat(repository.findPendingCalls).isEqualTo(4); // 25 + 25 + 10 + empty
        assertThat(summary.version()).isEqualTo(before + 3); // one publish per batch (the load goes with the first)
        assertThat(summary.routeCount()).isEqualTo(61);
        assertThat(summary.status()).isEqualTo("ready");
        assertThat(summary.pendingCount()).isZero();
        assertThat(summary.uniqueKm()).isPositive();
        assertThat(summary.totalDistanceKm()).isPositive();
        assertThat(summary.bounds().south()).isEqualTo(50.0);
        assertThat(summary.segments()).isEmpty();
        assertThat(service.summary(true).segments()).isNotEmpty();
        assertThat(repository.rows.values()).allSatisfy(track -> assertThat(track.matcherVersion()).isNull());
    }

    @Test
    void virtualRideIsStoredAsEmptyTrackAndNotDrawn() {
        UUID zwift = UUID.randomUUID();
        UUID virtual = UUID.randomUUID();
        UUID trainer = UUID.randomUUID();
        repository.addActivity(source(zwift, "Ride", "Zwift", 50.0));
        repository.addActivity(source(virtual, "VirtualRide", null, 50.2));
        // a plain trainer ride (Edge on the trainer) with GPS jitter around home
        repository.addActivity(new HeatmapTrackSource(trainer, "Ride", "Garmin Edge 530", true, line(50.3, 19.9)));

        service.refresh();

        assertThat(repository.rows.get(zwift).parts()).isEmpty();
        assertThat(repository.rows.get(virtual).parts()).isEmpty();
        assertThat(repository.rows.get(trainer).parts()).isEmpty();
        assertThat(service.summary(false).routeCount()).isZero();
        assertThat(service.maxCount()).isZero();
    }

    @Test
    void rawTrackIsSplitAtGpsJumps() {
        UUID id = UUID.randomUUID();
        List<GeoPoint> trace = new ArrayList<>(line(50.0, 19.9));
        trace.addAll(line(50.5, 19.9)); // ~55 km jump
        repository.addActivity(new HeatmapTrackSource(id, "Ride", null, null, trace));

        service.refresh();

        assertThat(repository.rows.get(id).parts()).hasSize(2).noneMatch(TrackPart::matched);
    }

    @Test
    void invalidateRebuildsChangedActivityAndDropsDeletedOne() {
        UUID kept = UUID.randomUUID();
        UUID deleted = UUID.randomUUID();
        repository.addActivity(source(kept, "Ride", null, 50.0));
        repository.addActivity(source(deleted, "Ride", null, 51.0));
        service.refresh();
        assertThat(service.summary(false).routeCount()).isEqualTo(2);

        repository.activities.put(kept, source(kept, "Ride", null, 52.0)); // new streams
        service.invalidate(kept);
        repository.activities.remove(deleted); // activity deleted: cascade removes its row
        repository.rows.remove(deleted);
        service.invalidate(deleted);
        service.refresh();

        ActivityHeatmapDto summary = service.summary(false);
        assertThat(summary.routeCount()).isEqualTo(1);
        assertThat(summary.bounds().south()).isEqualTo(52.0);
        assertThat(service.segmentsIn(49.9, 19.0, 51.5, 21.0)).isEmpty();
    }

    @Test
    void refreshRequestedDuringRunIsNotLost() {
        UUID late = UUID.randomUUID();
        repository.addActivity(source(UUID.randomUUID(), "Ride", null, 50.0));
        repository.onEmptyPending = () -> {
            repository.onEmptyPending = null;
            repository.addActivity(source(late, "Ride", null, 51.0));
            service.refreshAsync(); // concurrent caller: the run is in progress, only the rerun flag is set
        };

        service.refresh();

        assertThat(repository.rows).containsKey(late);
        assertThat(service.summary(false).routeCount()).isEqualTo(2);
    }

    @Test
    void rebuildAllClearsCacheAndRecomputesEverything() {
        UUID id = UUID.randomUUID();
        repository.addActivity(source(id, "Ride", null, 50.0));
        service.refresh();
        UUID stale = UUID.randomUUID();
        repository.rows.put(stale, new HeatmapTrack(stale, List.of(new TrackPart(line(53.0, 19.9), false)), null));

        service.rebuildAll();

        assertThat(repository.deleteAllCalls).isEqualTo(1);
        assertThat(repository.rows).containsOnlyKeys(id);
        assertThat(service.summary(false).routeCount()).isEqualTo(1);
        assertThat(service.summary(false).bounds().north()).isLessThan(51.0);
    }

    @Test
    void emptySummaryBeforeAnything() {
        ActivityHeatmapDto summary = service.summary(true);

        assertThat(summary.status()).isEqualTo("ready");
        assertThat(summary.bounds()).isNull();
        assertThat(summary.segments()).isEmpty();
        assertThat(summary.maxCount()).isZero();
    }

    @Test
    void enabledMatcherSnapsRidesAndStampsVersionOnEveryTrack() {
        matcher.enabled = true;
        UUID ride = UUID.randomUUID();
        UUID zwift = UUID.randomUUID();
        UUID swim = UUID.randomUUID();
        repository.addActivity(source(ride, "Ride", null, 50.0));
        repository.addActivity(source(zwift, "VirtualRide", null, 50.1));
        repository.addActivity(source(swim, "Swim", null, 50.2));

        service.refresh();

        assertThat(repository.rows.get(ride).parts()).isNotEmpty().allMatch(TrackPart::matched);
        assertThat(repository.rows.get(swim).parts()).isNotEmpty().noneMatch(TrackPart::matched);
        assertThat(repository.rows.values())
                .allSatisfy(track -> assertThat(track.matcherVersion()).isEqualTo(HeatmapTrackAssembler.VERSION));
        assertThat(matcher.calls).isEqualTo(1); // virtual and non-matchable sports never reach the matcher
        assertThat(service.summary(false).pendingCount()).isZero();
    }

    @Test
    void matcherOutageStoresRawTracksAndRetryRematchesThem() {
        matcher.enabled = true;
        matcher.down = true;
        for (int i = 0; i < 30; i++) {
            repository.addActivity(source(UUID.randomUUID(), "Ride", null, 50.0 + i * 0.01));
        }

        service.refresh(); // must terminate although null-version rows stay pending for the matcher

        assertThat(repository.rows).hasSize(30);
        assertThat(repository.rows.values()).allSatisfy(track -> {
            assertThat(track.matcherVersion()).isNull();
            assertThat(track.parts()).isNotEmpty().noneMatch(TrackPart::matched);
        });
        assertThat(matcher.calls).isEqualTo(1); // the rest of the pass skips the matcher
        assertThat(service.summary(false).routeCount()).isEqualTo(30);

        matcher.down = false;
        service.retryAfterMatcherOutage();

        assertThat(repository.rows.values()).allSatisfy(track -> {
            assertThat(track.matcherVersion()).isEqualTo(HeatmapTrackAssembler.VERSION);
            assertThat(track.parts()).allMatch(TrackPart::matched);
        });

        int callsAfterRecovery = matcher.calls;
        service.retryAfterMatcherOutage(); // matcher healthy → no-op
        assertThat(matcher.calls).isEqualTo(callsAfterRecovery);
    }

    @Test
    void finalNoMatchIsStoredRawWithVersion() {
        matcher.enabled = true;
        matcher.noMatch = true;
        UUID id = UUID.randomUUID();
        repository.addActivity(source(id, "Ride", null, 50.0));

        service.refresh();

        assertThat(repository.rows.get(id).matcherVersion()).isEqualTo(HeatmapTrackAssembler.VERSION);
        assertThat(repository.rows.get(id).parts()).isNotEmpty().noneMatch(TrackPart::matched);
    }

    private static HeatmapTrackSource source(UUID id, String sportType, String device, double lat) {
        return new HeatmapTrackSource(id, sportType, device, null, line(lat, 19.9));
    }

    /** ~1.4 km west → east, points every ~14 m. */
    private static List<GeoPoint> line(double lat, double lng) {
        List<GeoPoint> points = new ArrayList<>();
        for (int i = 0; i <= 100; i++) {
            points.add(new GeoPoint(lat, lng + i * 0.0002));
        }
        return points;
    }

    /** Echoes the trace as one on-road edge, so the assembler accepts it as fully matched. */
    private final class FakeMatcher implements MapMatcher {
        boolean enabled;
        boolean down;
        boolean noMatch;
        int calls;

        @Override
        public boolean isEnabled() {
            return enabled;
        }

        @Override
        public Optional<MatchedTrace> match(List<GeoPoint> trace, MatchProfile profile) {
            calls++;
            if (down) {
                throw new MapMatcherUnavailableException("connection refused", null);
            }
            if (noMatch) {
                return Optional.empty();
            }
            List<MatchedTrace.Point> points = trace.stream()
                    .map(p -> new MatchedTrace.Point(MatchedTrace.PointType.MATCHED, 0, false, false))
                    .toList();
            return Optional.of(new MatchedTrace(trace, List.of(new MatchedTrace.Edge(0, trace.size() - 1)), points));
        }
    }

    private static final class FakeRepository implements HeatmapTrackRepository {
        final Map<UUID, HeatmapTrackSource> activities = new LinkedHashMap<>();
        final Map<UUID, HeatmapTrack> rows = new LinkedHashMap<>();
        int findPendingCalls;
        int deleteAllCalls;
        Runnable onEmptyPending;

        void addActivity(HeatmapTrackSource source) {
            activities.put(source.activityId(), source);
        }

        @Override
        public List<HeatmapTrackSource> findPending(int matcherVersion, boolean matcherEnabled, int limit) {
            findPendingCalls++;
            List<HeatmapTrackSource> pending = pending(matcherVersion, matcherEnabled).stream().limit(limit).toList();
            if (pending.isEmpty() && onEmptyPending != null) {
                onEmptyPending.run();
            }
            return pending;
        }

        @Override
        public long countPending(int matcherVersion, boolean matcherEnabled) {
            return pending(matcherVersion, matcherEnabled).size();
        }

        private List<HeatmapTrackSource> pending(int version, boolean enabled) {
            return activities.values().stream().filter(s -> {
                HeatmapTrack row = rows.get(s.activityId());
                return row == null
                        || enabled && (row.matcherVersion() == null || row.matcherVersion() < version);
            }).toList();
        }

        @Override
        public void save(HeatmapTrack track) {
            rows.put(track.activityId(), track);
        }

        @Override
        public void invalidate(UUID activityId) {
            rows.remove(activityId);
        }

        @Override
        public void deleteAll() {
            deleteAllCalls++;
            rows.clear();
        }

        @Override
        public List<HeatmapTrack> findAll() {
            return List.copyOf(rows.values());
        }
    }
}
