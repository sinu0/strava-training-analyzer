package pl.strava.analizator.application.heatmap;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import pl.strava.analizator.application.dto.ActivityHeatmapBoundsDto;
import pl.strava.analizator.application.dto.ActivityHeatmapDto;
import pl.strava.analizator.application.dto.HeatmapSegmentDto;
import pl.strava.analizator.domain.heatmap.Geo;
import pl.strava.analizator.domain.heatmap.HeatmapAggregator;
import pl.strava.analizator.domain.heatmap.HeatmapSegmentView;
import pl.strava.analizator.domain.heatmap.HeatmapTrack;
import pl.strava.analizator.domain.heatmap.HeatmapTrackSource;
import pl.strava.analizator.domain.heatmap.TrackCleaner;
import pl.strava.analizator.domain.heatmap.TrackPart;
import pl.strava.analizator.domain.model.Activity;
import pl.strava.analizator.domain.port.HeatmapTrackRepository;

/**
 * Heatmap: per-activity tracks cached in {@code heatmap_tracks} + an in-memory aggregate served to tiles.
 *
 * <p>A single background run (single-flight) owns the working aggregate: it loads the cache once, applies
 * invalidations, builds pending tracks in batches and publishes an immutable copy after each batch. Readers only
 * see published snapshots. {@link #invalidate} deletes the row (durable) and queues the id; the run removes the id
 * from the aggregate and deletes the row again before building, so a track built from streams read just before an
 * update is never kept. A deleted activity loses its row by cascade; call {@link #invalidate} on delete to drop it
 * from memory too — otherwise it disappears on the next restart (full reload) or {@link #rebuildAll}.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class HeatmapService {

    static final int BATCH_SIZE = 25;
    // matcher seam: the lead replaces these with MapMatcher.isEnabled() / HeatmapTrackAssembler.VERSION
    private static final boolean MATCHER_ENABLED = false;
    private static final int MATCHER_VERSION = 0;

    private final HeatmapTrackRepository repository;

    private final AtomicBoolean running = new AtomicBoolean();
    private final AtomicBoolean rerun = new AtomicBoolean();
    private final AtomicBoolean reload = new AtomicBoolean();
    private final Set<UUID> invalidated = ConcurrentHashMap.newKeySet();
    /** Starts at boot time so a {@code ?v=} cached by the browser before a restart never matches new data. */
    private volatile Snapshot snapshot = new Snapshot(new HeatmapAggregator(), System.currentTimeMillis(), 0);
    private volatile long pendingCount;

    // owned by the running thread only (handed over through the `running` CAS)
    private HeatmapAggregator working;
    private final Map<UUID, Double> trackMeters = new HashMap<>();

    @Async
    public void refreshAsync() {
        refresh();
    }

    /** Clears the cache and recomputes every track. */
    @Async
    public void rebuildAll() {
        repository.deleteAll();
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
                current.totalKm(), aggregate.maxCount(), running.get() ? "rebuilding" : "ready",
                aggregate.uniqueKm(), current.version(), pendingCount);
    }

    public List<HeatmapSegmentView> segmentsIn(double minLat, double minLng, double maxLat, double maxLng) {
        return snapshot.aggregate().segmentsIn(minLat, minLng, maxLat, maxLng);
    }

    public int maxCount() {
        return snapshot.aggregate().maxCount();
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
        pendingCount = repository.countPending(MATCHER_VERSION, MATCHER_ENABLED);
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
            List<HeatmapTrackSource> batch = repository.findPending(MATCHER_VERSION, MATCHER_ENABLED, BATCH_SIZE);
            for (HeatmapTrackSource source : batch) {
                HeatmapTrack track = buildTrack(source);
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

    /** The one place a track is built — the map matcher plugs in here. */
    HeatmapTrack buildTrack(HeatmapTrackSource source) {
        if (Activity.isVirtualRide(source.stravaSportType(), source.deviceName())) {
            return new HeatmapTrack(source.activityId(), List.of(), null);
        }
        List<TrackPart> parts = TrackCleaner.clean(source.trace()).stream()
                .map(piece -> new TrackPart(piece, false))
                .toList();
        return new HeatmapTrack(source.activityId(), parts, null);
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
        snapshot = new Snapshot(working.copy(), snapshot.version() + 1, totalKm);
    }

    private record Snapshot(HeatmapAggregator aggregate, long version, double totalKm) {
    }
}
