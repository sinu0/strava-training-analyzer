package pl.strava.analizator.heatmap.adapters.persistence;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.PolylineCodec;
import pl.strava.analizator.domain.geo.GeoPoint;
import pl.strava.analizator.heatmap.domain.HeatmapTrack;
import pl.strava.analizator.heatmap.domain.HeatmapTrackSource;
import pl.strava.analizator.heatmap.domain.TrackPart;
import pl.strava.analizator.heatmap.domain.port.HeatmapTrackRepository;

/** {@code heatmap_tracks} on JDBC; reads only the lat/lng streams of {@code activities} (the table is huge). */
@Repository
@RequiredArgsConstructor
public class HeatmapTrackRepositoryAdapter implements HeatmapTrackRepository {

    private static final double PRECISION = 1e6;
    private static final TypeReference<List<StoredPart>> PARTS = new TypeReference<>() {
    };
    private static final TypeReference<double[]> COORDS = new TypeReference<>() {
    };
    // first element is a number: excludes missing key, JSON null (where ->0 returns null itself) and empty arrays
    private static final String PENDING = """
            FROM activities a
            LEFT JOIN heatmap_tracks t ON t.activity_id = a.id
            WHERE a.deleted_on_source_at IS NULL AND jsonb_typeof(a.streams -> 'lat' -> 0) = 'number' AND jsonb_typeof(a.streams -> 'lng' -> 0) = 'number'
              AND (t.activity_id IS NULL OR (? AND (t.matcher_version IS NULL OR t.matcher_version < ?)))
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    @Override
    public List<HeatmapTrackSource> findPending(int matcherVersion, boolean matcherEnabled, int limit) {
        return jdbc.query("""
                SELECT a.id,
                       -- older imports have no Strava sport type; map the generic one so they still get a profile
                       COALESCE(a.strava_sport_type, CASE a.sport_type WHEN 'cycling' THEN 'Ride'
                           WHEN 'running' THEN 'Run' WHEN 'walking' THEN 'Walk'
                           WHEN 'virtual_ride' THEN 'VirtualRide' END) AS strava_sport_type,
                       a.device_name, a.trainer,
                       (a.streams -> 'lat')::text AS lat, (a.streams -> 'lng')::text AS lng
                """ + PENDING + " ORDER BY a.started_at, a.id LIMIT ?",
                (rs, row) -> new HeatmapTrackSource(rs.getObject("id", UUID.class), rs.getString("strava_sport_type"),
                        rs.getString("device_name"), (Boolean) rs.getObject("trainer"), zip(read(rs.getString("lat"), COORDS),
                        read(rs.getString("lng"), COORDS))),
                matcherEnabled, matcherVersion, limit);
    }

    @Override
    public long countPending(int matcherVersion, boolean matcherEnabled) {
        Long count = jdbc.queryForObject("SELECT COUNT(*) " + PENDING, Long.class, matcherEnabled, matcherVersion);
        return count == null ? 0 : count;
    }

    @Override
    public void save(HeatmapTrack track) {
        List<StoredPart> parts = track.parts().stream()
                .map(part -> new StoredPart(part.matched(), PolylineCodec.encodeLatLng(
                        part.points().stream().map(p -> new double[]{p.lat(), p.lng()}).toList(), PRECISION)))
                .toList();
        jdbc.update("""
                INSERT INTO heatmap_tracks (activity_id, parts, matcher_version, computed_at)
                VALUES (?, CAST(? AS jsonb), ?, now())
                ON CONFLICT (activity_id) DO UPDATE SET parts = EXCLUDED.parts,
                    matcher_version = EXCLUDED.matcher_version, computed_at = EXCLUDED.computed_at
                """, track.activityId(), write(parts), track.matcherVersion());
    }

    @Override
    public void invalidate(UUID activityId) {
        jdbc.update("DELETE FROM heatmap_tracks WHERE activity_id = ?", activityId);
    }

    @Override
    public void deleteAll() {
        jdbc.update("DELETE FROM heatmap_tracks");
    }

    @Override
    public List<HeatmapTrack> findAll() {
        return jdbc.query("""
                SELECT t.activity_id, t.parts::text AS parts, t.matcher_version FROM heatmap_tracks t
                JOIN activities a ON a.id = t.activity_id WHERE a.deleted_on_source_at IS NULL
                """,
                (rs, row) -> new HeatmapTrack(rs.getObject("activity_id", UUID.class),
                        read(rs.getString("parts"), PARTS).stream()
                                .map(part -> new TrackPart(PolylineCodec.decodeToLatLng(part.p(), PRECISION).stream()
                                        .map(p -> new GeoPoint(p[0], p[1])).toList(), part.m()))
                                .toList(),
                        (Integer) rs.getObject("matcher_version")));
    }

    private static List<GeoPoint> zip(double[] lat, double[] lng) {
        int size = Math.min(lat.length, lng.length);
        List<GeoPoint> points = new ArrayList<>(size);
        for (int i = 0; i < size; i++) {
            points.add(new GeoPoint(lat[i], lng[i]));
        }
        return points;
    }

    private <T> T read(String json, TypeReference<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Corrupted heatmap JSON", exception);
        }
    }

    private String write(List<StoredPart> parts) {
        try {
            return objectMapper.writeValueAsString(parts);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Cannot serialize heatmap track", exception);
        }
    }

    /** Compact JSONB shape: {@code m} = matched, {@code p} = polyline at 1e6. */
    private record StoredPart(boolean m, String p) {
    }
}
