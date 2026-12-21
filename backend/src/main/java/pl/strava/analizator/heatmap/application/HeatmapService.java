package pl.strava.analizator.heatmap.application;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.heatmap.application.dto.ActivityHeatmapBoundsDto;
import pl.strava.analizator.heatmap.application.dto.ActivityHeatmapDto;
import pl.strava.analizator.heatmap.application.dto.HeatmapSegmentDto;
import pl.strava.analizator.domain.geo.Geo;
import pl.strava.analizator.domain.geo.GeoPoint;
import pl.strava.analizator.heatmap.domain.HeatmapAggregator;
import pl.strava.analizator.heatmap.domain.HeatmapSegmentView;
import pl.strava.analizator.heatmap.domain.HeatmapTrack;
import pl.strava.analizator.heatmap.domain.HeatmapTrackAssembler;
import pl.strava.analizator.heatmap.domain.HeatmapTrackSource;
import pl.strava.analizator.heatmap.domain.TrackCleaner;
import pl.strava.analizator.heatmap.domain.MatchProfile;
import pl.strava.analizator.heatmap.domain.TrackPart;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.heatmap.domain.port.HeatmapTrackRepository;
import pl.strava.analizator.domain.port.MapMatcher;
import pl.strava.analizator.domain.port.MapMatcher.MapMatcherUnavailableException;

/**
 * Heatmap: per-activity tracks cached in {@code heatmap_tracks} + an in-memory aggregate served to tiles.
 *
 * <p>A single background run (single-flight) owns the working aggregate: it loads the cache once, applies
 * invalidations, builds pending tracks in batches and publishes an immutable copy after each batch. Readers only
 * see published snapshots. {@link #invalidate} deletes the row (durable) and queues the id; the run removes the id
 * from the aggregate and deletes the row again before building, so a track built from streams read just before an
 * update is never kept. A deleted activity loses its row by cascade; call {@link #invalidate} on delete to drop it
 * from memory too — otherwise it disappears on the next restart (full reload) or {@link #rebuildAll}.
 *
 * <p>Map matching: with the matcher enabled every built track is stamped with {@link HeatmapTrackAssembler#VERSION}
 * (also virtual/unmatchable ones, so they are not pending forever). When the matcher is unreachable the rest of the
 * pass stores raw tracks with a null version (drawn now, rematched later) and {@link #retryAfterMatcherOutage}
 * re-runs the pass until the matcher answers.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class HeatmapService {

    static final int BATCH_SIZE = 25;
    /** A planned route point counts as "my road" within this distance of a ridden (map-matched) segment. */
    static final double FAMILIAR_RADIUS_M = 25;

    private final HeatmapTrackRepository repository;
    private final MapMatcher mapMatcher;

    private final AtomicBoolean running = new AtomicBoolean();
    private final AtomicBoolean rerun = new AtomicBoolean();
    private final AtomicBoolean reload = new AtomicBoolean();
    private final Set<UUID> invalidated = ConcurrentHashMap.newKeySet();
    /** Starts at boot time so a {@code ?v=} cached by the browser before a restart never matches new data. */
    private volatile Snapshot snapshot = new Snapshot(new HeatmapAggregator(), System.currentTimeMillis(), 0);
    private volatile long pendingCount;
    private volatile boolean matcherDown;

    // owned by the running thread only (handed over through the `running` CAS)
    private HeatmapAggregator working;
    private final Map<UUID, Double> trackMeters = new HashMap<>();

    @Async
    public void refreshAsync() {
        refresh();
    }

    /** Whether a background run (refresh, reload or rebuild) is working right now. */
    public boolean isRunning() {
        return running.get();
    }

    /** Clears the cache and recomputes every track. */
    @Async
    public void rebuildAll() {
        repository.deleteAll();
        reload.set(true);
        refresh();
    }

    /** Reloads the aggregate from the stored tracks (a ride was hidden or shown again); nothing is rematched. */
    @Async
    public void reloadAsync() {
        reload.set(true);
        refresh();
    }

    /** Drops the activity's track; the next refresh rebuilds it (or removes it when the activity is gone). */
    public void invalidate(UUID activityId) {
        repository.invalidate(activityId);
        invalidated.add(activityId);
    }

    public ActivityHeatmapDto summary(boolean includeSegments) {
        Snapshot current = snapshot;
        HeatmapAggregator aggregate = current.aggregate();
        HeatmapAggregator.Bounds b = aggregate.bounds();
        List<HeatmapSegmentDto> segments = includeSegments
                ? aggregate.segmentsIn(-90, -180, 90, 180).stream()
                        .map(s -> new HeatmapSegmentDto(s.lat1(), s.lng1(), s.lat2(), s.lng2(), s.count()))
                        .toList()
                : List.of();
        return new ActivityHeatmapDto(segments, aggregate.segmentCount(), aggregate.routeCount(),
                b == null ? null : new ActivityHeatmapBoundsDto(b.minLat(), b.minLng(), b.maxLat(), b.maxLng()),
                current.totalKm(), aggregate.maxCount(), isRunning() ? "rebuilding" : "ready",
                aggregate.uniqueKm(), current.version(), pendingCount);
    }

    public List<HeatmapSegmentView> segmentsIn(double minLat, double minLng, double maxLat, double maxLng) {
        return snapshot.aggregate().segmentsIn(minLat, minLng, maxLat, maxLng);
    }

    public int maxCount() {
        return snapshot.aggregate().maxCount();
    }

    /** Empty aggregate while the first load runs → 0, so routing never waits for the heatmap. */
    public double familiarMeters(List<double[]> polyline) {
        return snapshot.aggregate().familiarMeters(polyline, FAMILIAR_RADIUS_M);
    }

    /** Async through the proxy so a long rematch never blocks the shared scheduler thread. */
    @Async
    @Scheduled(fixedDelayString = "${map-matching.retry-ms:600000}", initialDelayString = "${map-matching.retry-ms:600000}")
    public void retryAfterMatcherOutage() {
        if (matcherDown) {
            refresh();
        }
    }

    /** Synchronous refresh; a call while another run is in progress makes that run go again instead. */
    void refresh() {
        rerun.set(true);
        while (rerun.get() && running.compareAndSet(false, true)) {
            try {
                rerun.set(false);
                runOnce();
            } catch (RuntimeException exception) {
                log.warn("Heatmap refresh failed, retried on the next refresh: {}", exception.getMessage(), exception);
            } finally {
                running.set(false);
            }
        }
    }

    private void runOnce() {
        matcherDown = false;
        pendingCount = repository.countPending(HeatmapTrackAssembler.VERSION, mapMatcher.isEnabled());
        while (true) {
            boolean changed = false;
            if (working == null || reload.getAndSet(false)) {
                working = new HeatmapAggregator();
                trackMeters.clear();
                List<HeatmapTrack> all = repository.findAll();
                all.forEach(this::apply);
                log.info("Heatmap cache loaded: {} tracks", all.size());
                changed = true;
            }
            for (UUID id : List.copyOf(invalidated)) {
                invalidated.remove(id);
                repository.invalidate(id);
                working.remove(id);
                trackMeters.remove(id);
                changed = true;
            }
            boolean matching = mapMatcher.isEnabled() && !matcherDown;
            List<HeatmapTrackSource> batch = repository.findPending(HeatmapTrackAssembler.VERSION, matching, BATCH_SIZE);
            for (HeatmapTrackSource source : batch) {
                HeatmapTrack track = buildTrackOrRaw(source, matching && !matcherDown);
                repository.save(track);
                apply(track);
            }
            if (changed || !batch.isEmpty()) {
                publish();
            }
            if (batch.isEmpty()) {
                pendingCount = 0;
                return;
            }
            pendingCount = Math.max(0, pendingCount - batch.size());
        }
    }

    private HeatmapTrack buildTrackOrRaw(HeatmapTrackSource source, boolean matching) {
        if (!matching) {
            return buildTrack(source, false);
        }
        try {
            return buildTrack(source, true);
        } catch (MapMatcherUnavailableException exception) {
            log.warn("Map matcher unavailable, storing raw tracks and retrying later: {}", exception.getMessage());
            matcherDown = true;
            return buildTrack(source, false);
        }
    }

    /** The one place a track is built. {@code matching}: snap to roads and stamp the assembler version. */
    HeatmapTrack buildTrack(HeatmapTrackSource source, boolean matching) {
        Integer version = matching ? HeatmapTrackAssembler.VERSION : null;
        // indoor rides have no route: a trainer ride's GPS is jitter around home
        if (Activity.isIndoor(source.trainer(), source.stravaSportType(), source.deviceName())) {
            return new HeatmapTrack(source.activityId(), List.of(), version);
        }
        List<List<GeoPoint>> pieces = TrackCleaner.clean(source.trace());
        Optional<MatchProfile> profile = matching
                ? HeatmapTrackAssembler.profileFor(source.stravaSportType())
                : Optional.empty();
        List<TrackPart> parts = new ArrayList<>();
        for (List<GeoPoint> piece : pieces) {
            parts.addAll(profile
                    .flatMap(p -> mapMatcher.match(piece, p))
                    .map(match -> HeatmapTrackAssembler.assemble(piece, match))
                    .orElseGet(() -> HeatmapTrackAssembler.raw(piece)));
        }
        return new HeatmapTrack(source.activityId(), parts, version);
    }

    private void apply(HeatmapTrack track) {
        working.add(track);
        double meters = 0;
        for (TrackPart part : track.parts()) {
            for (int i = 1; i < part.points().size(); i++) {
                meters += Geo.distanceMeters(part.points().get(i - 1), part.points().get(i));
            }
        }
        trackMeters.put(track.activityId(), meters);
    }

    private void publish() {
        working.maxCount(); // settle lazy max/bounds so the published copy is never mutated by readers
        double totalKm = trackMeters.values().stream().mapToDouble(Double::doubleValue).sum() / 1000;
        long started = System.nanoTime();
        snapshot = new Snapshot(working.copy(), snapshot.version() + 1, totalKm);
        log.debug("Heatmap published: {} segments → {}, {} ms", working.segmentCount(),
                snapshot.aggregate().segmentCount(), (System.nanoTime() - started) / 1_000_000);
    }

    private record Snapshot(HeatmapAggregator aggregate, long version, double totalKm) {
    }
}
